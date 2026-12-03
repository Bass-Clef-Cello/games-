"""Packs a Quaternius glTF (.gltf + .bin + PNGs, CC0) into one small .glb for the open world:
keeps only position, normal, first UV, joints and weights; quantises weights and normals;
drops normal/roughness maps; shrinks the colour texture.
Usage: python3 pack_glb.py <in.gltf> <out.glb> [texture_px]"""
import json, struct, sys, os, io
import numpy as np
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
PX = int(sys.argv[3]) if len(sys.argv) > 3 else 512
base = os.path.dirname(src)
g = json.load(open(src))
bins = [open(os.path.join(base, b['uri']), 'rb').read() for b in g['buffers']]
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def read(ai):
    a = g['accessors'][ai]; bv = g['bufferViews'][a['bufferView']]
    dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', dt.itemsize * n)
    raw = bins[bv['buffer']]
    if stride == dt.itemsize * n: return np.frombuffer(raw, dt, a['count'] * n, off).reshape(a['count'], n)
    return np.stack([np.frombuffer(raw, dt, n, off + i * stride) for i in range(a['count'])])
out = bytearray(); views = []; accs = []
def put(arr, ctype, typ, target=None, normalized=False, minmax=False):
    while len(out) % 4: out.append(0)
    off = len(out); out.extend(arr.tobytes())
    v = {'buffer': 0, 'byteOffset': off, 'byteLength': arr.nbytes}
    if target: v['target'] = target
    views.append(v)
    a = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': arr.shape[0], 'type': typ}
    if normalized: a['normalized'] = True
    if minmax: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
for m in g['meshes']:
    for p in m['primitives']:
        at = p['attributes']; na = {}
        na['POSITION'] = put(read(at['POSITION']).astype(np.float32), 5126, 'VEC3', 34962, minmax=True)
        nrm = read(at['NORMAL']).astype(np.float32)
        na['NORMAL'] = put(np.round(np.clip(nrm, -1, 1) * 127).astype(np.int8).repeat(1, 1).reshape(-1, 3), 5120, 'VEC3', 34962, normalized=True)
        na['TEXCOORD_0'] = put(read(at['TEXCOORD_0']).astype(np.float32), 5126, 'VEC2', 34962)
        j = read(at['JOINTS_0'])
        na['JOINTS_0'] = put(j.astype(np.uint8) if j.max() < 256 else j.astype(np.uint16), 5121 if j.max() < 256 else 5123, 'VEC4', 34962)
        w = read(at['WEIGHTS_0']).astype(np.float64)
        if g['accessors'][at['WEIGHTS_0']].get('normalized'): w = w / np.iinfo(read(at['WEIGHTS_0']).dtype).max
        w = w / np.maximum(w.sum(1, keepdims=True), 1e-9); wq = np.round(w * 255).astype(np.int32)
        wq[np.arange(len(wq)), wq.argmax(1)] += 255 - wq.sum(1)     # each row sums to exactly 255
        na['WEIGHTS_0'] = put(wq.astype(np.uint8), 5121, 'VEC4', 34962, normalized=True)
        idx = read(p['indices']).reshape(-1)
        p['indices'] = put(idx.astype(np.uint16 if idx.max() < 65536 else np.uint32), 5123 if idx.max() < 65536 else 5125, 'SCALAR', 34963)
        p['attributes'] = na
for s in g.get('skins', []):
    s['inverseBindMatrices'] = put(read(s['inverseBindMatrices']).astype(np.float32), 5126, 'MAT4')
# only colour textures survive
used = set()
for mat in g['materials']:
    mat.pop('normalTexture', None); mat.pop('occlusionTexture', None); mat.pop('emissiveTexture', None)
    pbr = mat.setdefault('pbrMetallicRoughness', {}); pbr.pop('metallicRoughnessTexture', None)
    pbr['metallicFactor'] = 0; pbr['roughnessFactor'] = 0.85
    if 'baseColorTexture' in pbr: used.add(g['textures'][pbr['baseColorTexture']['index']]['source'])
imgs, remap = [], {}
for i in sorted(used):
    im = Image.open(os.path.join(base, g['images'][i]['uri']))
    alpha = im.mode in ('RGBA', 'LA') and np.asarray(im.convert('RGBA'))[..., 3].min() < 250
    im = im.convert('RGBA' if alpha else 'RGB')
    im.thumbnail((PX, PX), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'PNG' if alpha else 'JPEG', **({'optimize': True} if alpha else {'quality': 82, 'optimize': True}))
    while len(out) % 4: out.append(0)
    off = len(out); out.extend(b.getvalue()); views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(b.getvalue())})
    remap[i] = len(imgs); imgs.append({'bufferView': len(views) - 1, 'mimeType': 'image/png' if alpha else 'image/jpeg', 'name': g['images'][i].get('name', '')})
texs, tremap = [], {}
for ti, t in enumerate(g.get('textures', [])):
    if t['source'] in remap: tremap[ti] = len(texs); texs.append({'source': remap[t['source']], **({'sampler': t['sampler']} if 'sampler' in t else {})})
for mat in g['materials']:
    pbr = mat['pbrMetallicRoughness']
    if 'baseColorTexture' in pbr: pbr['baseColorTexture'] = {'index': tremap[pbr['baseColorTexture']['index']]}
g['images'], g['textures'], g['accessors'], g['bufferViews'] = imgs, texs, accs, views
if not imgs: g.pop('images'); g.pop('textures')
g['buffers'] = [{'byteLength': len(out)}]
g['extensionsUsed'] = sorted(set(g.get('extensionsUsed', [])) | {'KHR_mesh_quantization'})
g['extensionsRequired'] = sorted(set(g.get('extensionsRequired', [])) | {'KHR_mesh_quantization'})
js = json.dumps(g, separators=(',', ':')).encode()
js += b' ' * ((4 - len(js) % 4) % 4)
while len(out) % 4: out.append(0)
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(out)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x004E4942) + bytes(out)
open(dst, 'wb').write(glb)
print(os.path.basename(dst), len(glb), 'bytes,', len(imgs), 'textures')
