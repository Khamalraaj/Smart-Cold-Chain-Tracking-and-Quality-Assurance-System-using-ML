with open(r'K:\downloads\logiq\logiq\frontend\src\pages\HomePage.jsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for i, l in enumerate(lines):
    if '<IslandDiorama' in l:
        lines[i] = '            <IslandDiorama height={640} bg="f4efe9" />\n'
        break

with open(r'K:\downloads\logiq\logiq\frontend\src\pages\HomePage.jsx', 'w', encoding='utf-8') as f:
    f.writelines(lines)

print('Updated HomePage.jsx successfully!')

