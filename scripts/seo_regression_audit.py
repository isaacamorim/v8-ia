from __future__ import annotations
import os, re, sys, posixpath, json, subprocess, xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlsplit, unquote, urljoin

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://nh.ind.br"
KNOWN_PUBLIC_BUT_NOT_LOCAL = {"politica_de_privacidade.html"}
EXCLUDED_DIRS = {"Imgs", "Imgs backup 22_05_26", "node_modules", ".git", ".venv", ".vs", "phpmailer"}

def files_walk():
    for current, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in EXCLUDED_DIRS]
        rel_dir = Path(current).relative_to(ROOT)
        for name in files:
            yield rel_dir / name

errors=[]; warnings=[]
all_files={p.as_posix().lower() for p in files_walk() if (ROOT/p).is_file()}
html_files=[p for p in files_walk() if p.suffix.lower()==".html" and (ROOT/p).is_file()]

# robots.txt casing and sitemap declaration
robots_names=[p.name for p in ROOT.iterdir() if p.name.lower()=="robots.txt"]
if robots_names != ["robots.txt"]: errors.append("Expected exactly one lowercase robots.txt; found "+repr(robots_names))
robots=(ROOT/"robots.txt").read_text(encoding="utf-8",errors="replace")
if not re.search(r"(?im)^Sitemap:\s*https://nh\.ind\.br/sitemap\.xml\s*$",robots): errors.append("robots.txt does not declare the project sitemap")
if re.search(r"(?im)^User-agent:\s*Googlebot\s*$",robots): warnings.append("Specific Googlebot group overrides wildcard; review its disallow rules")
for agent in ("Bingbot","Yandex"):
    m=re.search(r"(?ims)^User-agent:\s*"+agent+r"\s*$([\s\S]*?)(?=^User-agent:|\Z)",robots)
    if m and not re.search(r"(?im)^Disallow:\s*/Reposicao/",m.group(1)): errors.append(agent+" group does not block the intentionally excluded parts portal")
print("robots: checked lowercase filename, sitemap declaration, and crawler groups")

# Sitemap structure, unique locs, local targets, canonicals, hreflang loc completeness
try:
    tree=ET.parse(ROOT/"sitemap.xml"); root=tree.getroot()
except Exception as e:
    errors.append("sitemap XML parse failed: "+str(e)); root=None
if root is not None:
    ns={"s":"http://www.sitemaps.org/schemas/sitemap/0.9","x":"http://www.w3.org/1999/xhtml"}
    entries=root.findall("s:url",ns)
    locs=[e.findtext("s:loc",namespaces=ns) for e in entries]
    if len(locs)!=len(set(locs)): errors.append("sitemap contains duplicate <loc> values")
    locset=set(locs)
    groups={}
    for entry in entries:
        loc=entry.findtext("s:loc",namespaces=ns)
        u=urlsplit(loc or "")
        if u.scheme!="https" or u.netloc.lower()!="nh.ind.br": errors.append("noncanonical sitemap URL: "+str(loc)); continue
        rel=unquote(u.path.lstrip("/")) or "index.html"
        key=posixpath.normpath(rel).lower()
        if key not in all_files:
            if key in KNOWN_PUBLIC_BUT_NOT_LOCAL: warnings.append("public sitemap URL absent from local workspace: "+key)
            else: errors.append("sitemap target absent locally: "+str(loc))
        elif key.endswith(".html"):
            source=ROOT/rel
            head=source.read_text(encoding="utf-8",errors="replace").split("</head>",1)[0]
            cm=re.search(r"""<link\b(?=[^>]*\brel=["']canonical["'])[^>]*\bhref=["']([^"']+)""",head,re.I)
            if cm and cm.group(1)!=loc: errors.append("sitemap URL is not page canonical: "+str(loc)+" => "+cm.group(1))
            if re.search(r"""<meta\b(?=[^>]*\bname=["']robots["'])[^>]*\bcontent=["'][^"']*noindex""",head,re.I): errors.append("noindex URL in sitemap: "+str(loc))
        alts={a.attrib.get("hreflang"):a.attrib.get("href") for a in entry.findall("x:link",ns)}
        if alts:
            groups[loc]=alts
            for href in alts.values():
                if href not in locset: errors.append("hreflang URL missing its own sitemap loc: "+str(href))
    for loc,alts in groups.items():
        expected=set(alts.values())
        for alt in expected & locset:
            other=groups.get(alt)
            if other is None or set(other.values())!=expected: errors.append("nonreciprocal sitemap hreflang set at "+alt)
    print("sitemap: XML valid; locs="+str(len(locs))+"; unique="+str(len(set(locs)))+"; hreflang groups="+str(len(groups)))

# JSON-LD scripts are parsed only after removing HTML comments (templates often contain examples).
jsonld_count=0
for page in html_files:
    source=(ROOT/page).read_text(encoding="utf-8",errors="replace")
    source=re.sub(r"<!--[\s\S]*?-->", "", source)
    for block in re.findall(r"""<script\b(?=[^>]*type=["']application/ld\+json["'])[^>]*>([\s\S]*?)</script\s*>""",source,re.I):
        jsonld_count+=1
        try: json.loads(block)
        except Exception as e: errors.append("invalid JSON-LD in "+page.as_posix()+": "+str(e))
print("JSON-LD: parsed "+str(jsonld_count)+" active blocks")

# .htaccess: static redirect fixtures and direct HTTPS targets
ht=(ROOT/".htaccess").read_text(encoding="utf-8",errors="replace")
seo=ht.split("# SEO: permanent redirects",1)[-1].split("RewriteCond %{SERVER_PORT}",1)[0]
rules=[]
for line in seo.splitlines():
    m=re.match(r"\s*RewriteRule\s+(\S+)\s+(\S+)\s+\[([^]]+)\]",line)
    if m:
        try: rules.append((re.compile(m.group(1)),m.group(2),m.group(3),line.strip()))
        except re.error as e: errors.append("invalid rewrite regex "+line.strip()+": "+str(e))
for _,target,flags,line in rules:
    if "R=301" not in flags: errors.append("SEO redirect is not permanent: "+line)
    if not target.startswith("https://nh.ind.br/"): errors.append("SEO redirect does not go directly to canonical HTTPS: "+line)

def redirect(source):
    src=source.lstrip("/")
    for pattern,target,flags,line in rules:
        m=pattern.fullmatch(src)
        if m:
            return re.sub(r"\$(\d+)",lambda q:m.group(int(q.group(1))) or "",target)
    return None
fixtures={
 "index.html":"/",
 "index_en.html":"/index-en.html","index_es.html":"/index-es.html",
 "Reposicao/frontend/index-es.html":"/Reposicao/frontend/index.html",
 "maq/pnh/pnh400-en.html":"/maq/pnh400/pnh400-en.html",
 "maq/pnh/pnh400-es.html":"/maq/pnh400/pnh400-es.html",
 "maq/pnh400/pnh400_en.html":"/maq/pnh400/pnh400-en.html",
 "maq/pnh400/pnh400_es.html":"/maq/pnh400/pnh400-es.html",
 "maq/smnh/smnh.html":"/maq/snh/smnh.html",
 "maq/bsnh/bsnh.html":"/maq/bsnh/pnh60.html",
 "maq/bsnh/bsnh_en.html":"/maq/bsnh/pnh60-en.html",
 "maq/bsnh/bsnh_es.html":"/maq/bsnh/pnh60-es.html",
 "maq/pnh60/pnh60.html":"/maq/bsnh/pnh60.html",
 "maq/ema/ema_en.html":"/maq/emanh/emanh-en.html",
 "maq/ema/ema_es.html":"/maq/emanh/emanh-es.html",
 "maq/ema/emanh.html":"/maq/emanh/emanh.html",
 "maq/evanh/evanh-old_en.html":"/maq/evanh/evanh-en.html",
 "maq/evanh/evanh-old_es.html":"/maq/evanh/evanh-es.html",
 "maq/ccnh/ccnh.html":"/maq/dsnh/ccnh.html",
 "maq/ccnh/ccnh-en.html":"/maq/dsnh/ccnh-en.html",
 "maq/ccnh/ccnh-es.html":"/maq/dsnh/ccnh-es.html",
 "maq/snh/snh.html":"/maq/snh/smnh.html",
 "maq/snh/smnh_en.html":"/maq/snh/smnh-en.html",
 "maq/dtnh/tto_en.html":"/maq/dtnh/tto-en.html",
 "maq/dtnh/tto_es.html":"/maq/dtnh/tto-es.html",
}
for source,expected in fixtures.items():
    result=redirect(source)
    if not result: errors.append("missing redirect fixture: /"+source); continue
    u=urlsplit(result); actual=u.path
    if actual!=expected: errors.append("wrong redirect /"+source+" => "+actual+"; expected "+expected)
    rel=unquote(actual.lstrip("/")) or "index.html"
    if rel.lower() not in all_files: errors.append("redirect target absent locally: /"+source+" => "+result)
for source in ("produtos.html","produtos-en.html","produtos-es.html","trabalhe_conosco-en.html","trabalhe_conosco-es.html","maq/dsnh/dsnh.html","maq/pnh/pnh.html"):
    if redirect(source): errors.append("unsupported generic redirect remains: /"+source)
print("redirects: "+str(len(rules))+" rules parsed; "+str(len(fixtures))+" source/destination fixtures passed")

# Direct home links and stale absolute HTML URLs
anchor_re=re.compile(r"""<a\b[^>]*?\bhref\s*=\s*(["'])(.*?)\1""",re.I|re.S)
home_redirect_links=[]; missing_links=[]
for p in html_files:
    rel=p.as_posix()
    if any(part in rel.split("/") for part in ("Reposicao","menu","footer-rodape")): continue
    content=(ROOT/p).read_text(encoding="utf-8",errors="replace")
    base=BASE+"/"+rel
    for m in anchor_re.finditer(content):
        href=m.group(2).strip()
        if not href or href.startswith("#"): continue
        u=urlsplit(urljoin(base,href))
        if u.netloc.lower() not in ("nh.ind.br","www.nh.ind.br"): continue
        path=unquote(u.path.lstrip("/")) or "index.html"
        key=posixpath.normpath(path).lower()
        if u.path=="/index.html": home_redirect_links.append((rel,href))
        if key not in all_files and key not in KNOWN_PUBLIC_BUT_NOT_LOCAL and not u.path.endswith("/"):
            missing_links.append((rel,href))
if home_redirect_links: errors.append(str(len(home_redirect_links))+" internal anchors still target /index.html")
if missing_links: warnings.append(str(len(missing_links))+" local-anchor targets are absent from workspace (review; may exist remotely)")
print("internal anchors: redirects-to-home="+str(len(home_redirect_links))+"; missing-local="+str(len(missing_links)))
for src,href in missing_links[:12]: print("  missing:",src,"=>",href)

if errors:
    print("FAIL")
    for e in errors: print("ERROR:",e)
    sys.exit(1)
print("PASS" if not warnings else "PASS WITH WARNINGS")
for w in warnings: print("WARNING:",w)

