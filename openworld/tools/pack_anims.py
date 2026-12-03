"""Pack the clips the open world needs from the Universal Animation Library into a small GLB.

python3 pack_anims.py UAL1_Standard.glb out.glb

Keeps the skeleton nodes and the chosen clips only (no mesh). Rotations are stored as normalized
int16 (allowed for animation outputs in glTF 2.0), the pelvis keeps its translation, other
translations and all scale tracks are dropped so the clips fit every body shape. Tracks that never
move are cut to a single key.
"""
import json, struct, sys

CLIPS = {
    'Idle_Loop': 'idle', 'Idle_Talking_Loop': 'talk', 'Walk_Loop': 'walk', 'Jog_Fwd_Loop': 'jog',
    'Interact': 'interact', 'PickUp_Table': 'pickup',
}
COMP = {5126: ('f', 4), 5122: ('h', 2), 5123: ('H', 2), 5120: ('b', 1), 5121: ('B', 1)}
NUM = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}


def load(p):
    b = open(p, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    g = json.loads(b[20:20 + n])
    off = 20 + n
    ln = struct.unpack('<I', b[off:off + 4])[0]
    return g, b[off + 8:off + 8 + ln]


def read(g, bin_, i):
    a = g['accessors'][i]
    v = g['bufferViews'][a['bufferView']]
    c, sz = COMP[a['componentType']]
    k = NUM[a['type']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    st = v.get('byteStride', sz * k)
    out = []
    for j in range(a['count']):
        out.append(struct.unpack_from('<' + c * k, bin_, o + j * st))
    return out


def main(src, dst):
    g, b = load(src)
    nodes = g['nodes']
    keep = [i for i, n in enumerate(nodes) if 'mesh' not in n and not n.get('name', '').endswith('_leaf_l') and not n.get('name', '').endswith('_leaf_r')]
    remap = {o: i for i, o in enumerate(keep)}
    out_nodes = []
    for o in keep:
        n = {k: v for k, v in nodes[o].items() if k in ('name', 'translation', 'rotation', 'scale')}
        ch = [remap[c] for c in nodes[o].get('children', []) if c in remap]
        if ch:
            n['children'] = ch
        out_nodes.append(n)
    roots = [remap[o] for o in keep if not any(o in nodes[p].get('children', []) for p in keep)]

    blob = bytearray()
    views, accs = [], []

    def push(data, comp, typ, count, norm=False, mm=None):
        while len(blob) % 4:
            blob.append(0)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data)})
        blob.extend(data)
        a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': count, 'type': typ}
        if norm:
            a['normalized'] = True
        if mm:
            a['min'], a['max'] = mm
        accs.append(a)
        return len(accs) - 1

    anims = []
    for a in g['animations']:
        if a['name'] not in CLIPS:
            continue
        times = {}
        chans, samps = [], []
        for c in a['channels']:
            node, path = c['target']['node'], c['target']['path']
            if node not in remap or path == 'scale':
                continue
            name = nodes[node].get('name')
            if path == 'translation' and name != 'pelvis':
                continue
            s = a['samplers'][c['sampler']]
            t = read(g, b, s['input'])
            vals = read(g, b, s['output'])
            if all(max(abs(x - y) for x, y in zip(v, vals[0])) < 1e-4 for v in vals):
                t, vals = t[:1], vals[:1]
            key = (len(t), t[0][0], t[-1][0])
            if key not in times:
                times[key] = push(struct.pack('<%df' % len(t), *[x[0] for x in t]), 5126, 'SCALAR', len(t), mm=([t[0][0]], [t[-1][0]]))
            if path == 'rotation':
                q = []
                for v in vals:
                    q.extend(max(-32767, min(32767, round(x * 32767))) for x in v)
                out = push(struct.pack('<%dh' % len(q), *q), 5122, 'VEC4', len(vals), norm=True)
            else:
                flat = [x for v in vals for x in v]
                out = push(struct.pack('<%df' % len(flat), *flat), 5126, 'VEC3', len(vals))
            samps.append({'input': times[key], 'output': out, 'interpolation': 'LINEAR'})
            chans.append({'sampler': len(samps) - 1, 'target': {'node': remap[node], 'path': path}})
        anims.append({'name': CLIPS[a['name']], 'channels': chans, 'samplers': samps})
    missing = set(CLIPS.values()) - {a['name'] for a in anims}
    assert not missing, missing
    while len(blob) % 4:
        blob.append(0)
    gl = {'asset': {'version': '2.0', 'generator': 'pack_anims.py (Universal Animation Library by Quaternius, CC0)'},
          'scene': 0, 'scenes': [{'nodes': roots}], 'nodes': out_nodes, 'animations': anims,
          'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    js = json.dumps(gl, separators=(',', ':')).encode()
    while len(js) % 4:
        js += b' '
    body = struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob)
    open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + len(body)) + body)
    print(dst, 12 + len(body), 'bytes,', len(anims), 'clips')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
