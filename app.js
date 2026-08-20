const subjectEl = document.getElementById('subject');
const objectivesEl = document.getElementById('objectives');
const knowledgeEl = document.getElementById('knowledge');
const canvas = document.getElementById('canvas');
const workspace = document.getElementById('workspace');
const linksLayer = document.getElementById('linksLayer');
const emptyState = document.getElementById('emptyState');
const zoomLabel = document.getElementById('zoomLabel');

let nodes = [];
let links = [];
let zoom = 1;
let nodeCounter = 0;

const stopwords = new Set([
  'de','da','do','das','dos','e','em','um','uma','para','por','com','que','se',
  'a','o','as','os','ao','aos','à','às','no','na','nos','nas','são','é','ser',
  'pode','podem','como','mais','menos','muito','muita','muitos','muitas'
]);

const relationRules = [
  {re:/\b(causa|causa[m]?|provoca|provocam|gera|geram|leva a|levam a|resulta em|resultam em)\b/i, verb:'leva a'},
  {re:/\b(apresenta|apresentam|possui|possuem|tem|têm|contém|contem)\b/i, verb:'apresenta'},
  {re:/\b(divide-se em|dividem-se em|classifica-se em|classificam-se em)\b/i, verb:'divide-se em'},
  {re:/\b(ativa|ativam|estimula|estimulam|favorece|favorecem)\b/i, verb:'ativa'},
  {re:/\b(inibe|inibem|reduz|reduzem|bloqueia|bloqueiam)\b/i, verb:'reduz'},
  {re:/\b(ocorre por|ocorre pela|ocorre através|acontece por)\b/i, verb:'ocorre por'},
  {re:/\b(é exemplo de|são exemplos de|exemplo de)\b/i, verb:'exemplifica'},
  {re:/\b(formado por|formada por|composto por|composta por)\b/i, verb:'é formado por'},
  {re:/\b(regulado por|regulada por|controlado por|controlada por)\b/i, verb:'é regulado por'},
  {re:/\b(associado a|associada a|relacionado a|relacionada a)\b/i, verb:'associa-se a'}
];

function sanitizeText(t){
  return (t || '')
    .replace(/[•●▪◦►→⇒]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function limit4Words(text){
  let clean = sanitizeText(text)
    .replace(/^[\d\.\)\-\:]+/, '')
    .replace(/[.;,]+$/,'')
    .trim();
  if(!clean) return '';
  const words = clean.split(/\s+/);
  return words.slice(0,4).join(' ');
}

function titleCaseSmart(text){
  if(!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function splitLines(text){
  return text.split(/\n+/)
    .map(sanitizeText)
    .filter(Boolean);
}

function extractObjectiveConcept(line){
  let txt = line
    .replace(/^(identificar|compreender|explicar|descrever|diferenciar|relacionar|analisar|entender|estudar|caracterizar|discutir|avaliar|reconhecer)\b/i,'')
    .trim();
  return titleCaseSmart(limit4Words(txt || line));
}

function meaningfulWords(text){
  return sanitizeText(text.toLowerCase())
    .replace(/[^\p{L}\p{N}\s-]/gu,' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !stopwords.has(w));
}

function scoreLineForObjective(line, objective){
  const a = new Set(meaningfulWords(line));
  const b = meaningfulWords(objective);
  let score = 0;
  b.forEach(w => { if(a.has(w)) score += 3; });
  if(line.toLowerCase().includes(objective.toLowerCase())) score += 5;
  return score;
}

function inferRelation(line){
  for(const rule of relationRules){
    const match = line.match(rule.re);
    if(match){
      const idx = match.index;
      const before = sanitizeText(line.slice(0, idx));
      const after = sanitizeText(line.slice(idx + match[0].length));
      if(before && after){
        return {
          source: titleCaseSmart(limit4Words(before)),
          verb: rule.verb,
          target: titleCaseSmart(limit4Words(after))
        };
      }
    }
  }

  const colon = line.indexOf(':');
  if(colon > 0){
    return {
      source: titleCaseSmart(limit4Words(line.slice(0,colon))),
      verb:'apresenta',
      target:titleCaseSmart(limit4Words(line.slice(colon+1)))
    };
  }

  const dashParts = line.split(/\s[-–—]\s/);
  if(dashParts.length >= 2){
    return {
      source:titleCaseSmart(limit4Words(dashParts[0])),
      verb:'relaciona-se a',
      target:titleCaseSmart(limit4Words(dashParts.slice(1).join(' ')))
    };
  }

  return null;
}

function createNode(text, x, y, type='concept'){
  const node = {
    id:'n'+(++nodeCounter),
    text:limit4Words(text) || 'Novo conceito',
    x,y,type
  };
  nodes.push(node);
  return node;
}

function findOrCreateNode(text, x, y, type='concept'){
  const key = sanitizeText(text).toLowerCase();
  let existing = nodes.find(n => sanitizeText(n.text).toLowerCase() === key);
  if(existing) return existing;
  return createNode(text,x,y,type);
}

function addLink(fromId, toId, verb){
  if(!fromId || !toId || fromId === toId) return;
  const exists = links.some(l => l.from===fromId && l.to===toId && l.verb===verb);
  if(!exists) links.push({id:'l'+Date.now()+Math.random(),from:fromId,to:toId,verb:limit4Words(verb || 'relaciona-se a')});
}

function generateMap(){
  nodes = [];
  links = [];
  nodeCounter = 0;

  const subject = titleCaseSmart(limit4Words(subjectEl.value || 'Assunto principal'));
  const objectives = splitLines(objectivesEl.value);
  const notes = splitLines(knowledgeEl.value);

  const root = createNode(subject, 930, 610, 'root');

  const objectiveNodes = [];
  const objectiveCount = Math.max(objectives.length, 1);
  const radiusX = 520;
  const radiusY = 360;

  (objectives.length ? objectives : ['Conteúdo estudado']).forEach((obj, i) => {
    const angle = (Math.PI * 2 * i / objectiveCount) - Math.PI/2;
    const x = root.x + Math.cos(angle) * radiusX;
    const y = root.y + Math.sin(angle) * radiusY;
    const on = createNode(extractObjectiveConcept(obj), x, y, 'objective');
    objectiveNodes.push({node:on, raw:obj});
    addLink(root.id,on.id,'é estudado por');
  });

  const grouped = objectiveNodes.map(o => ({...o, lines:[]}));
  notes.forEach(line => {
    let bestIndex = 0, bestScore = -1;
    grouped.forEach((g,i)=>{
      const s = scoreLineForObjective(line,g.raw);
      if(s > bestScore){bestScore=s;bestIndex=i;}
    });
    grouped[bestIndex].lines.push(line);
  });

  grouped.forEach((group, gi) => {
    const center = group.node;
    const branchLines = group.lines.slice(0, 10);

    branchLines.forEach((line, li) => {
      const rel = inferRelation(line);
      const side = gi % 2 === 0 ? 1 : -1;
      const baseX = center.x + side * (250 + (li%3)*70);
      const baseY = center.y + (li - (branchLines.length-1)/2) * 78;

      if(rel){
        const src = findOrCreateNode(rel.source, center.x + side*150, baseY);
        const tgt = findOrCreateNode(rel.target, baseX + side*130, baseY + ((li%2)?24:-24));

        if(src.id !== center.id && !links.some(l=>l.to===src.id)){
          addLink(center.id, src.id, 'relaciona-se a');
        }
        addLink(src.id,tgt.id,rel.verb);
      } else {
        const concept = findOrCreateNode(titleCaseSmart(limit4Words(line)), baseX, baseY);
        addLink(center.id,concept.id,'relaciona-se a');
      }
    });
  });

  if(notes.length === 0){
    objectiveNodes.forEach((o,i)=>{
      const n = createNode('Adicione conceitos',o.node.x + (i%2? -250:250),o.node.y + 90);
      addLink(o.node.id,n.id,'é detalhado por');
    });
  }

  render();
  organize();
  workspace.scrollTo({left:560,top:330,behavior:'smooth'});
}

function render(){
  emptyState.style.display = nodes.length ? 'none' : 'block';
  canvas.querySelectorAll('.node,.link-label').forEach(el=>el.remove());

  nodes.forEach(node=>{
    const el = document.createElement('div');
    el.className = `node ${node.type || ''}`;
    el.dataset.id = node.id;
    el.style.left = node.x+'px';
    el.style.top = node.y+'px';
    el.innerHTML = `<span class="node-text">${escapeHtml(node.text)}</span>
      <div class="node-actions">
        <button class="node-action edit" title="Editar">✎</button>
        <button class="node-action del" title="Excluir">×</button>
      </div>`;
    canvas.appendChild(el);
    enableDrag(el,node);

    el.addEventListener('dblclick',()=>editNode(node));
    el.querySelector('.edit').addEventListener('click',e=>{e.stopPropagation();editNode(node);});
    el.querySelector('.del').addEventListener('click',e=>{
      e.stopPropagation();
      nodes = nodes.filter(n=>n.id!==node.id);
      links = links.filter(l=>l.from!==node.id && l.to!==node.id);
      render();
    });
  });

  drawLinks();
}

function drawLinks(){
  linksLayer.innerHTML = `
    <defs>
      <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="strokeWidth">
        <path d="M0,0 L8,4 L0,8 z" fill="#8d9aaa"></path>
      </marker>
    </defs>`;

  links.forEach(link=>{
    const a = nodes.find(n=>n.id===link.from);
    const b = nodes.find(n=>n.id===link.to);
    if(!a||!b)return;

    const aEl = canvas.querySelector(`.node[data-id="${a.id}"]`);
    const bEl = canvas.querySelector(`.node[data-id="${b.id}"]`);
    if(!aEl||!bEl)return;

    const ax = a.x + aEl.offsetWidth/2;
    const ay = a.y + aEl.offsetHeight/2;
    const bx = b.x + bEl.offsetWidth/2;
    const by = b.y + bEl.offsetHeight/2;

    const dx = bx-ax, dy=by-ay;
    const mx = (ax+bx)/2, my=(ay+by)/2;
    const curve = Math.min(90,Math.abs(dx)*0.12);
    const c1x = ax + dx*0.35;
    const c1y = ay + (Math.abs(dx)>Math.abs(dy) ? (dy>0?curve:-curve)*.2 : dy*.2);
    const c2x = bx - dx*0.35;
    const c2y = by - (Math.abs(dx)>Math.abs(dy) ? (dy>0?curve:-curve)*.2 : dy*.2);

    const path = document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d',`M ${ax} ${ay} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${bx} ${by}`);
    path.setAttribute('fill','none');
    path.setAttribute('stroke','#96a4b5');
    path.setAttribute('stroke-width','1.5');
    path.setAttribute('marker-end','url(#arrow)');
    linksLayer.appendChild(path);

    const label = document.createElement('div');
    label.className='link-label';
    label.textContent=link.verb;
    label.style.left=(mx - 30)+'px';
    label.style.top=(my - 11)+'px';
    label.title='Clique para editar';
    label.onclick=()=>{
      const v=prompt('Verbo de ligação:',link.verb);
      if(v!==null){link.verb=limit4Words(v)||link.verb;render();}
    };
    canvas.appendChild(label);
  });
}

function enableDrag(el,node){
  let dragging=false, sx=0, sy=0, ox=0, oy=0;
  el.addEventListener('pointerdown',e=>{
    if(e.target.closest('button')) return;
    dragging=true;
    sx=e.clientX;sy=e.clientY;ox=node.x;oy=node.y;
    el.setPointerCapture(e.pointerId);
    el.style.cursor='grabbing';
  });
  el.addEventListener('pointermove',e=>{
    if(!dragging)return;
    node.x=ox+(e.clientX-sx)/zoom;
    node.y=oy+(e.clientY-sy)/zoom;
    el.style.left=node.x+'px';
    el.style.top=node.y+'px';
    drawLinksRefreshOnly();
  });
  el.addEventListener('pointerup',e=>{
    dragging=false;
    el.style.cursor='grab';
    try{el.releasePointerCapture(e.pointerId)}catch{}
    render();
  });
}

function drawLinksRefreshOnly(){
  canvas.querySelectorAll('.link-label').forEach(el=>el.remove());
  drawLinks();
}

function editNode(node){
  const val = prompt('Texto do conceito (máximo 4 palavras):',node.text);
  if(val!==null){
    node.text = titleCaseSmart(limit4Words(val)) || node.text;
    render();
  }
}

function organize(){
  if(!nodes.length)return;
  const root = nodes.find(n=>n.type==='root') || nodes[0];
  root.x=1000; root.y=650;

  const objectiveNodes=nodes.filter(n=>n.type==='objective');
  objectiveNodes.forEach((n,i)=>{
    const angle=(Math.PI*2*i/Math.max(1,objectiveNodes.length))-Math.PI/2;
    n.x=root.x+Math.cos(angle)*540;
    n.y=root.y+Math.sin(angle)*370;
  });

  objectiveNodes.forEach((obj,oi)=>{
    const descendants = links.filter(l=>l.from===obj.id)
      .map(l=>nodes.find(n=>n.id===l.to))
      .filter(Boolean)
      .filter(n=>n.type!=='objective' && n.type!=='root');
    descendants.forEach((n,i)=>{
      const dir = obj.x < root.x ? -1 : 1;
      n.x = obj.x + dir*(240 + (i%2)*170);
      n.y = obj.y + (i - (descendants.length-1)/2)*86;
    });
  });

  // arrange remaining nodes around their source
  links.forEach((l,i)=>{
    const a=nodes.find(n=>n.id===l.from), b=nodes.find(n=>n.id===l.to);
    if(!a||!b||b.type==='objective'||b.type==='root')return;
    if(Math.abs(b.x-a.x)<40 && Math.abs(b.y-a.y)<40){
      const dir=a.x<root.x?-1:1;
      b.x=a.x+dir*220;
      b.y=a.y+(i%3-1)*75;
    }
  });
  render();
}

function openLinkDialog(){
  if(nodes.length<2){alert('Adicione pelo menos dois conceitos.');return;}
  const from=document.getElementById('linkFrom');
  const to=document.getElementById('linkTo');
  from.innerHTML=to.innerHTML='';
  nodes.forEach(n=>{
    from.add(new Option(n.text,n.id));
    to.add(new Option(n.text,n.id));
  });
  document.getElementById('linkVerb').value='relaciona-se a';
  document.getElementById('linkDialog').showModal();
}

document.getElementById('confirmLink').addEventListener('click',e=>{
  e.preventDefault();
  const from=document.getElementById('linkFrom').value;
  const to=document.getElementById('linkTo').value;
  const verb=document.getElementById('linkVerb').value;
  addLink(from,to,verb);
  document.getElementById('linkDialog').close();
  render();
});

document.getElementById('btnAddNode').onclick=()=>{
  const text=prompt('Novo conceito (máximo 4 palavras):','Novo conceito');
  if(!text)return;
  createNode(titleCaseSmart(limit4Words(text)), 950+Math.random()*300, 560+Math.random()*220);
  render();
};
document.getElementById('btnAddLink').onclick=openLinkDialog;
document.getElementById('btnGenerate').onclick=generateMap;
document.getElementById('btnOrganize').onclick=organize;

document.getElementById('btnClear').onclick=()=>{
  if(confirm('Limpar todo o mapa e os campos?')){
    subjectEl.value='';objectivesEl.value='';knowledgeEl.value='';
    nodes=[];links=[];nodeCounter=0;render();
  }
};

document.getElementById('btnExample').onclick=()=>{
  subjectEl.value='Câncer';
  objectivesEl.value=`Diferenciar neoplasias benignas e malignas
Explicar apoptose
Relacionar fatores de risco
Compreender alterações genéticas`;
  knowledgeEl.value=`Neoplasias benignas: bem delimitadas
Neoplasias malignas: invasão de tecidos
Tumores malignos apresentam metástase
Apoptose ocorre por via mitocondrial
Apoptose ocorre por via extrínseca
Via mitocondrial causa liberação de citocromo C
Citocromo C forma apoptossomo
Apoptossomo ativa caspase 9
Tabagismo favorece dano ao DNA
Radiação favorece dano ao DNA
Obesidade associa-se a ambiente hormonal
Proto-oncogenes podem virar oncogenes
Genes supressores bloqueiam progressão celular`;
};

function setZoom(next){
  zoom=Math.max(.4,Math.min(1.6,next));
  canvas.style.transform=`scale(${zoom})`;
  zoomLabel.textContent=Math.round(zoom*100)+'%';
}
document.getElementById('btnZoomIn').onclick=()=>setZoom(zoom+.1);
document.getElementById('btnZoomOut').onclick=()=>setZoom(zoom-.1);

function escapeHtml(s){
  return s.replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}

document.getElementById('btnExport').onclick=async()=>{
  if(!nodes.length){alert('Gere um mapa primeiro.');return;}
  const clone=canvas.cloneNode(true);
  clone.style.transform='none';
  clone.querySelectorAll('.node-actions').forEach(x=>x.remove());

  const serializer=new XMLSerializer();
  const foreign=document.createElementNS('http://www.w3.org/2000/svg','foreignObject');
  foreign.setAttribute('width','2200');
  foreign.setAttribute('height','1400');

  const wrapper=document.createElement('div');
  wrapper.setAttribute('xmlns','http://www.w3.org/1999/xhtml');
  wrapper.style.width='2200px';
  wrapper.style.height='1400px';
  wrapper.style.position='relative';
  wrapper.style.background='#ffffff';
  wrapper.appendChild(clone);

  foreign.appendChild(wrapper);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('xmlns','http://www.w3.org/2000/svg');
  svg.setAttribute('width','2200');
  svg.setAttribute('height','1400');
  svg.appendChild(foreign);

  const svgData=serializer.serializeToString(svg);
  const blob=new Blob([svgData],{type:'image/svg+xml;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const img=new Image();
  img.onload=()=>{
    const c=document.createElement('canvas');
    c.width=2200;c.height=1400;
    const ctx=c.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
    ctx.drawImage(img,0,0);
    URL.revokeObjectURL(url);
    c.toBlob(png=>{
      const a=document.createElement('a');
      a.href=URL.createObjectURL(png);
      a.download=(subjectEl.value.trim()||'mapa-conceitual').replace(/[^\w\d-]+/g,'_')+'.png';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    },'image/png');
  };
  img.onerror=()=>alert('Seu navegador bloqueou a exportação. Tente usar Chrome ou Edge.');
  img.src=url;
};

render();
