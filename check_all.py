import re
import os

def check_missing(file_path):
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()

    lines = content.split('\n')
    missing_bg = []
    missing_text = []
    missing_border = []
    
    for i, line in enumerate(lines):
        if 'print:' in line: continue
        # ignore lines with useTheme because they might do conditional logic
        
        # find bg-white not followed by dark:bg (with some slack)
        if re.search(r'\bbg-white(?!\s*/)(?![^"\'`<>]*dark:bg)', line):
            missing_bg.append((i+1, line.strip()))
        
        # text-slate-900 not followed by dark:text
        if re.search(r'\btext-slate-900(?![^"\'`<>]*dark:text)', line):
            missing_text.append((i+1, line.strip()))
            
        # border-[#e2e8f0] not followed by dark:border
        if re.search(r'border-\[#e2e8f0\](?![^"\'`<>]*dark:border)', line):
            missing_border.append((i+1, line.strip()))

    return missing_bg, missing_text, missing_border

for root, _, files in os.walk('artifacts/admin/src'):
    for file in files:
        if file.endswith('.tsx') or file.endswith('.ts'):
            file_path = os.path.join(root, file)
            try:
                b, t, bo = check_missing(file_path)
                if b or t or bo:
                    print(f"--- {file_path} ---")
                    for line_no, line in b[:2]: print(f"bg: {line_no}: {line}")
                    for line_no, line in t[:2]: print(f"text: {line_no}: {line}")
                    for line_no, line in bo[:2]: print(f"border: {line_no}: {line}")
            except Exception as e:
                pass
