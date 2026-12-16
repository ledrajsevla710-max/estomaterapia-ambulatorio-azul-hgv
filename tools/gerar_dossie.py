"""Gera cópia técnica de um commit exato, sem imagens, configuração real ou dados."""
import argparse, hashlib, json, pathlib, subprocess, zipfile
parser=argparse.ArgumentParser()
parser.add_argument("--commit", required=True)
parser.add_argument("--output", default="dossie-inpi")
args=parser.parse_args()
def git(*a):
    return subprocess.check_output(["git",*a])
sha=git("rev-parse","--verify",args.commit+"^{commit}").decode().strip()
paths=git("ls-tree","-r","--name-only","-z",sha).decode().split("\0")
def permitido(p):
    return (p in {"index.html","admin.html","cadastro-profissional.html","ambulatorio.html","README.md"}
            or (p.startswith(("css/","js/","sql/","tests/","integrations/","docs/","tools/"))
                and pathlib.PurePosixPath(p).suffix in {".css",".js",".cjs",".sql",".md",".py",".json"})) and p!="js/config.js"
out=pathlib.Path(args.output);out.mkdir(parents=True,exist_ok=True)
dest=out/f"hgv-tecnico-{sha[:12]}.zip"
manifest={"commit":sha,"algoritmo":"SHA-256","arquivos":{}}
with zipfile.ZipFile(dest,"w",compression=zipfile.ZIP_DEFLATED) as z:
    for p in sorted(filter(permitido,paths)):
        data=git("show",sha+":"+p)
        manifest["arquivos"][p]=hashlib.sha256(data).hexdigest()
        z.writestr(p,data)
    z.writestr("MANIFESTO.json",json.dumps(manifest,ensure_ascii=False,indent=2))
digest=hashlib.sha256(dest.read_bytes()).hexdigest()
(out/"SHA256.txt").write_text(f"{digest}  {dest.name}\n",encoding="utf-8")
print(f"{dest}\nSHA-256: {digest}\nRevise os arquivos antes do depósito; não altere o ZIP escolhido.")
