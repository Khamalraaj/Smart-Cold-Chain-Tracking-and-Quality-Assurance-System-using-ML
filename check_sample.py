with open(r'K:\downloads\logiq\logiq\frontend\public\sample-3d.html', 'r', encoding='utf-8') as f:
    c = f.read()

print('Length:', len(c))
print('Has unpkg:', 'unpkg.com' in c)
idx = c.find('<script type="module">')
print('Module script index:', idx)
if idx != -1:
    end = c.find('</script>', idx)
    script = c[idx + len('<script type="module">'):end]
    with open(r'K:\downloads\logiq\logiq\test_script.js', 'w', encoding='utf-8') as out:
        out.write(script)
    print('Wrote test_script.js, length:', len(script))

