#!/usr/bin/env python3
"""Post-deploy HTTP acceptance check for nh.ind.br (stdlib only, low request rate)."""
import argparse, html.parser, socket, ssl, time, urllib.error, urllib.parse, urllib.request, xml.etree.ElementTree as ET

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl): return None

class Tags(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(); self.canonical=None; self.alt={}; self.in_text=False; self.text=''
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag=='link':
            rel=a.get('rel','').lower().split()
            if 'canonical' in rel: self.canonical=a.get('href')
            if 'alternate' in rel and a.get('hreflang'): self.alt[a['hreflang'].lower()]=a.get('href')
        if tag in ('title','h1'): self.in_text=True
    def handle_endtag(self, tag):
        if tag in ('title','h1'): self.in_text=False
    def handle_data(self, data):
        if self.in_text: self.text += data

def neterr(e):
    r=getattr(e,'reason',e)
    if isinstance(r,socket.gaierror): return 'DNS: '+str(r)
    if isinstance(r,(ssl.SSLError,ssl.CertificateError)): return 'TLS: '+str(r)
    if isinstance(r,(socket.timeout,TimeoutError,ConnectionError,OSError)): return 'conexão: '+str(r)
    return 'rede: '+str(r)

def get_chain(opener, url, timeout, pause, limit):
    seen=set(); chain=[]; current=url
    for hop in range(limit+1):
        if current in seen: return None,current,chain,'loop de redirect'
        seen.add(current)
        if hop: time.sleep(pause)
        req=urllib.request.Request(current,headers={'User-Agent':'NH-SEO-postdeploy-check/1.0'})
        try:
            res=opener.open(req,timeout=timeout); status,headers,body=res.status,res.headers,res.read(2000000); res.close()
        except urllib.error.HTTPError as e:
            status,headers,body=e.code,e.headers,e.read(2000000); e.close()
        except (urllib.error.URLError,ssl.SSLError,socket.timeout,TimeoutError,OSError) as e:
            return None,current,chain,neterr(e)
        loc=headers.get('Location')
        if status in (301,302,303,307,308) and loc:
            nxt=urllib.parse.urljoin(current,loc); chain.append((status,current,nxt))
            if hop==limit: return (status,headers,body),current,chain,'limite de redirects excedido'
            current=nxt; continue
        return (status,headers,body),current,chain,None
    return None,current,chain,'limite de redirects excedido'

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--base-url',default='https://nh.ind.br')
    p.add_argument('--timeout',type=float,default=12)
    p.add_argument('--delay',type=float,default=1.0)
    p.add_argument('--max-redirects',type=int,default=5)
    a=p.parse_args()
    if a.timeout<=0 or a.max_redirects<0: p.error('timeout deve ser positivo e redirects não negativo')
    a.delay=max(.5,a.delay); base=a.base_url.rstrip('/')
    if urllib.parse.urlparse(base).scheme not in ('http','https'): p.error('base-url precisa usar HTTP ou HTTPS')
    tests=[
      ('raiz','/','/', 'html',None),('index legado','/index.html','/','html',None),
      ('robots','/robots.txt',None,'robots',None),('sitemap','/sitemap.xml',None,'sitemap',None),
      ('PNH400 EN antigo','/maq/pnh/pnh400-en.html','/maq/pnh400/pnh400-en.html','html',None),
      ('PNH400 ES antigo','/maq/pnh/pnh400-es.html','/maq/pnh400/pnh400-es.html','html',None),
      ('SMNH antigo','/maq/smnh/smnh.html','/maq/snh/smnh.html','html',None),
      ('portal EN antigo','/Reposicao/frontend/index-en.html','/Reposicao/frontend/index.html','html',None),
      ('portal ES antigo','/Reposicao/frontend/index-es.html','/Reposicao/frontend/index.html','html',None),
      ('Empacotamento PT','/empacotamento.html',None,'html','pt-br'),
      ('Empacotamento EN','/empacotamento-en.html',None,'html','en'),
      ('Empacotamento ES','/empacotamento-es.html',None,'html','es'),
      ('comercial Beneficiamento','/beneficiamento.html',None,'html',None),
      ('comercial PNH400','/maq/pnh400/pnh400.html',None,'html',None),
      ('comercial PNH60 PT','/maq/bsnh/pnh60.html',None,'html','pt-br'),
      ('comercial PNH60 EN','/maq/bsnh/pnh60-en.html',None,'html','en'),
      ('comercial PNH60 ES','/maq/bsnh/pnh60-es.html',None,'html','es'),
      ('catálogo citado no link PNH60 PT','/pdfs/Catalogo%20Digital%20-%20pnh60.pdf',None,'pdf',None),
      ('catálogo citado no link PNH60 EN','/pdfs/Catalogo%20Digital%20-%20pnh60.pdf',None,'pdf',None),
      ('catálogo citado no link PNH60 ES','/pdfs/Catalogo%20Digital%20-%20pnh60.pdf',None,'pdf',None),
      ('privacidade PT','/politica_de_privacidade.html',None,'html','pt-br'),
      ('privacidade EN','/politica_de_privacidade-en.html',None,'html','en'),
      ('privacidade ES','/politica_de_privacidade-es.html',None,'html','es')]
    opener=urllib.request.build_opener(NoRedirect); bad=0
    for idx,(label,path,dest,kind,lang) in enumerate(tests):
        if idx: time.sleep(a.delay)
        url=base+path; result,final,chain,error=get_chain(opener,url,a.timeout,a.delay,a.max_redirects)
        if error: bad+=1; print(f'FAIL {label}: {error}; cadeia={chain}'); continue
        status,headers,body=result; issues=[]
        if not 200<=status<300: issues.append(f'HTTP {status}')
        if urllib.parse.urlparse(final).scheme.lower()!='https': issues.append('destino final não usa HTTPS')
        aliases={'index legado','PNH400 EN antigo','PNH400 ES antigo','SMNH antigo','portal EN antigo','portal ES antigo'}
        if label in aliases and (not chain or chain[0][0]!=301): issues.append('alias não respondeu com redirect 301')
        if label in aliases and len(chain)!=1: issues.append(f'cadeia de redirect inesperada: {len(chain)} saltos')
        if dest and urllib.parse.urlparse(final).path!=dest: issues.append('destino final inesperado')
        ctype=headers.get('Content-Type','').lower()
        if kind=='pdf' and ('application/pdf' not in ctype or not body.startswith(b'%PDF-')): issues.append(f'PDF ausente/inválido ({ctype or "sem Content-Type"})')
        if kind=='robots' and 'Sitemap:' not in body.decode('utf-8','replace'): issues.append('diretiva Sitemap ausente')
        if kind=='sitemap':
            try: ET.fromstring(body)
            except ET.ParseError as e: issues.append(f'XML inválido: {e}')
        if kind=='html':
            doc=Tags(); doc.feed(body.decode('utf-8','replace'))
            if not doc.text.strip(): issues.append('title/H1 sem conteúdo')
            if doc.canonical:
                c=urllib.parse.urlparse(urllib.parse.urljoin(final,doc.canonical)); f=urllib.parse.urlparse(final)
                if c.netloc.lower()!=f.netloc.lower() or c.path!=f.path: issues.append('canonical divergente: '+doc.canonical)
            elif status==200: issues.append('canonical ausente')
            if lang:
                required={'pt-br','en','es'}
                missing=required-doc.alt
                if missing: issues.append('hreflang ausente: '+', '.join(sorted(missing)))
                if lang not in doc.alt: issues.append(f'hreflang {lang} ausente')
                group=None
                if label.startswith('Empacotamento '): group={'pt-br':'/empacotamento.html','en':'/empacotamento-en.html','es':'/empacotamento-es.html','x-default':'/empacotamento.html'}
                elif label.startswith('privacidade '): group={'pt-br':'/politica_de_privacidade.html','en':'/politica_de_privacidade-en.html','es':'/politica_de_privacidade-es.html','x-default':'/politica_de_privacidade.html'}
                elif label.startswith('comercial PNH60 '): group={'pt-br':'/maq/bsnh/pnh60.html','en':'/maq/bsnh/pnh60-en.html','es':'/maq/bsnh/pnh60-es.html','x-default':'/maq/bsnh/pnh60.html'}
                if group:
                    for locale,path_expected in group.items():
                        href=doc.alt.get(locale)
                        actual=urllib.parse.urlparse(urllib.parse.urljoin(final,href)) if href else None
                        if not actual or actual.path!=path_expected or actual.scheme.lower()!='https':
                            issues.append(f'hreflang {locale} aponta para destino incorreto')
        if issues: bad+=1; print(f'FAIL {label}: {"; ".join(issues)}; HTTP {status}; final={final}; redirects={len(chain)}')
        else: print(f'PASS {label}: HTTP {status}; final={final}; redirects={len(chain)}; bytes={len(body)}')
    print(f'Resultado: {len(tests)-bad}/{len(tests)} aprovados; intervalo mínimo={a.delay:.1f}s; timeout={a.timeout:.1f}s')
    return int(bad>0)
if __name__=='__main__': raise SystemExit(main())