"""Small helper used while refactoring the single-file game: replace or insert whole
top-level functions in faith-and-betrayal.html by name.

    python3 tests/splice.py <file-with-new-functions.js>

Every top-level `function name(` / `async function name(` / `const NAME =` block in the
input replaces the block of the same name in the game; blocks that do not exist yet are
inserted before the line `/* @@INSERT@@ */` (or before ENGINE HOOKS)."""
import re, sys

GAME = __file__.rsplit('/', 2)[0] + '/faith-and-betrayal.html'
HEAD = re.compile(r'^(?:async )?function (\w+)\(|^const (\w+) = ')


def blocks(lines):
    """A top-level block runs until the next line that starts a new top-level statement."""
    out, i = [], 0
    while i < len(lines):
        m = HEAD.match(lines[i])
        if not m:
            i += 1
            continue
        name = m.group(1) or m.group(2)
        j = i + 1
        while j < len(lines) and (lines[j] == '' or lines[j][0] in ' \t}])'):
            j += 1
        k = j - 1
        while k > i and lines[k].strip() == '':
            k -= 1
        out.append((name, i, k))
        i = j
    return out


def main():
    game = open(GAME).read().split('\n')
    if sys.argv[1] == '--list':
        u = next(k for k, l in enumerate(game) if l.startswith("const FB = window.FB;"))
        for n, a, b in blocks(game[u:]):
            if n in sys.argv[2:]:
                print(n, a + u + 1, b + u + 1)
        return
    src = open(sys.argv[1]).read().split('\n')
    new = {n: src[a:b + 1] for n, a, b in blocks(src)}
    ui_start = next(k for k, l in enumerate(game) if l.startswith("const FB = window.FB;"))
    for name, body in new.items():
        found = [(a, b) for n, a, b in blocks(game[ui_start:]) if n == name]
        if found:
            a, b = found[0]
            game[ui_start + a: ui_start + b + 1] = body
            print('replaced', name)
        else:
            k = next(k for k, l in enumerate(game) if '   ENGINE HOOKS' in l) - 1
            game[k:k] = body + ['']
            print('inserted', name)
    open(GAME, 'w').write('\n'.join(game))


main()
