/* =========================================================
   Datos compartidos: trámites, preguntas y requisitos de la UEES
   (los usan la página del cliente y el panel del estudiante)
   ========================================================= */

/* Horario de atención (debe coincidir con horas_atencion() en supabase.sql) */
const HORARIO = {
  ZONA: 'America/Guayaquil',
  HORAS: ['08:00', '09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'],  // 8–12 y 13–17
  DIAS_HABILES: 15,     // cuántos días hábiles hacia adelante se ofrecen (desde mañana)
};
const DIAS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/* Fecha y hora de una cita en la zona de Guayaquil, a partir del valor guardado en la base */
function partesGye(iso){
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: HORARIO.ZONA, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'})
    .formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return {fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}`};
}
/* 'YYYY-MM-DD' -> 'lunes 14 de diciembre' */
function etiquetaDia(ymd){
  const d = new Date(ymd + 'T12:00:00');
  return `${DIAS_ES[d.getDay()]} ${d.getDate()} de ${MESES_ES[d.getMonth()]}`;
}
/* Próximos días hábiles (desde mañana, hora de Guayaquil) */
function diasHabiles(){
  const hoy = partesGye(new Date().toISOString()).fecha;
  const out = []; const d = new Date(hoy + 'T12:00:00');
  while (out.length < HORARIO.DIAS_HABILES){
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  }
  return out;
}

/* Conexión a Supabase (config.js) */
function conectar(opciones){
  const cfg = window.CONFIG || {};
  if (!cfg.SUPABASE_URL || cfg.SUPABASE_URL.includes('XXXX') || !cfg.SUPABASE_ANON_KEY || cfg.SUPABASE_ANON_KEY.includes('XXXX')) return null;
  return supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, opciones);
}
const SIN_CONFIG = '<section class="card" style="max-width:640px;margin:3rem auto"><h2>Falta configurar la conexión</h2><p class="muted">Abra el archivo <b>config.js</b> y pegue la URL y la clave pública (anon) de su proyecto de Supabase. Vea INSTALACION.md.</p></section>';

const esc =s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtDate = iso => iso ? new Date(iso).toLocaleDateString('es-EC', {day:'2-digit', month:'short', year:'numeric'}) : '';
const fmtDateTime = iso => iso ? new Date(iso).toLocaleString('es-EC', {day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'}) : '';
const todayStr = () => { const t = new Date(); return new Date(t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const daysSince = ymd => Math.floor((new Date(todayStr() + 'T00:00:00') - new Date(ymd + 'T00:00:00')) / 864e5);

const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);

const YN  = [{v:'si', l:'Sí'}, {v:'no', l:'No'}];
const YNN = [...YN, {v:'nose', l:'No sé'}];

/* Textos de requisitos (documento REQUISITOS del Consultorio) */
const D = {
  cedActor: 'Copia de cédula y certificado de votación, a color, de la parte actora (quien presenta la demanda)',
  partidas: 'Partida de nacimiento de los hijos/as actualizada (original)',
  testigos: 'Copias de cédula de tres testigos que hayan presenciado el hecho que se demanda, con teléfono, ocupación y dirección anotados',
  curador:  'Copia de cédula del curador ad-lítem y de 2 insinuadores (familiares), con teléfono, ocupación y dirección anotados',
  dirSi:    'Dirección completa y exacta donde vive el demandado/a (calle principal y secundaria, manzana, villa, parroquia, referencias con nombres), croquis, foto de la casa y foto del demandado/a',
  dirNo:    '5 solicitudes dirigidas al Registro Civil, Consejo Nacional Electoral, IESS, DINARDAP e Interagua, con el recibido o la negativa de cada institución (antes de hacer las publicaciones por la prensa)',
};
/* Un requisito condicional solo se pide si aplica según las respuestas */
const opt = (a, cond, text) => cond ? [text] : [];
const dir = a => [a.dir === 'si' ? D.dirSi : D.dirNo];
const tieneHijos = a => a.hijos === 'menores' || a.hijos === 'mayores';

const GRATUITO = a => [
  'Copia a blanco y negro de la cédula del solicitante',
  'Copia de una planilla de servicios básicos (luz, agua o teléfono)',
  ...opt(a, a.elig_planilla === 'no', 'Carta firmada por el titular de la planilla en la que indique que usted vive en ese domicilio'),
  ...opt(a, a.elig_trabaja === 'dep' || a.elig_trabaja === 'indep', 'Certificado de trabajo o rol de pago'),
  'Certificado del IESS (afiliado, no registra afiliación o cesante)',
  '2 certificados de honorabilidad (firmados, con número de cédula y teléfono)',
];

/* Preguntas reutilizables */
const qHijos = (label = '¿Tienen hijos/as?') => ({id:'hijos', type:'choice', label,
  options:[{v:'menores', l:'Sí, al menos uno es menor de edad'}, {v:'mayores', l:'Sí, todos son mayores de edad'}, {v:'no', l:'No'}]});
const qAlimFijados = {id:'alim_fijados', type:'choice', label:'¿Ya existe una pensión de alimentos fijada para los hijos/as?', showIf:a => a.hijos === 'menores', options:YN};
const qViven = {id:'hijos_viven', type:'choice', label:'¿Los hijos/as viven con usted?', showIf:a => a.hijos === 'menores' && a.alim_fijados === 'no', options:YN};
const qBienes = {id:'bienes', type:'choice', label:'¿Adquirieron bienes juntos? (casa, terreno, vehículo)', options:YNN};
const qDir = (who = 'la persona a quien va a demandar') => ({id:'dir', type:'choice', label:`¿Conoce la dirección exacta donde vive ${who}?`,
  help:'Es necesaria para citar (notificar) a la otra parte. Si no la conoce, le indicaremos qué solicitudes debe hacer.', options:YN});
const qNumHijos = {id:'hijos_num', type:'number', label:'¿Cuántos hijos/as están involucrados?', min:1, max:20};
const qEdades = {id:'hijos_edades', type:'text', label:'¿Qué edades tienen?', placeholder:'Ej. 4 y 9 años'};

const GROUPS = {
  divorcio: {name:'Divorcio', area:'Familia', color:'#831335', letter:'D', desc:'Terminar un matrimonio, de mutuo acuerdo o por demanda.'},
  union:    {name:'Unión de hecho', area:'Familia', color:'#a8495d', letter:'U', desc:'Disolver una unión de hecho o reconocerla tras el fallecimiento de la pareja.'},
  alimentos:{name:'Pensión de alimentos', area:'Niñez y adolescencia', color:'#b07a1f', letter:'A', desc:'Pedir una pensión para los hijos/as, o defenderse de una demanda de alimentos.'},
  ninez:    {name:'Tenencia, visitas y patria potestad', area:'Niñez y adolescencia', color:'#55707d', letter:'N', desc:'Tenencia, régimen de visitas, recuperación de menor y patria potestad.'},
  curador:  {name:'Curador especial', area:'Niñez y adolescencia', color:'#6a4c6e', letter:'C', desc:'Nombrar un curador para representar a un menor de edad en un trámite.'},
};
const GROUP_ORDER = ['divorcio', 'union', 'alimentos', 'ninez', 'curador'];

const CATS = {
  divorcio_mutuo: {
    group:'divorcio', name:'Divorcio por mutuo consentimiento', prefix:'DMC',
    desc:'Ambos cónyuges estamos de acuerdo en divorciarnos.',
    questions:[qHijos(), qAlimFijados, qViven, qBienes],
    docs:a => [
      'Copia de cédula y certificado de votación, a color, de ambos cónyuges',
      'Acta de matrimonio actualizada (original)',
      ...opt(a, tieneHijos(a), D.partidas),
      ...opt(a, a.bienes === 'si', 'Documentos que acrediten los bienes adquiridos'),
      ...opt(a, a.hijos_viven === 'si', 'Certificado bancario a su nombre (de cualquier entidad bancaria)'),
      ...opt(a, a.hijos === 'menores', D.curador),
    ],
  },
  divorcio_litigioso: {
    group:'divorcio', name:'Divorcio contencioso (litigioso)', prefix:'DLT',
    desc:'Quiero divorciarme, pero mi cónyuge no está de acuerdo.',
    questions:[
      {id:'causal', type:'choice', label:'¿Cuál es la situación principal?', help:'Elija la que mejor describa su caso. Un practicante lo revisará con usted.',
       options:[{v:'abandono', l:'Abandono del hogar'}, {v:'violencia', l:'Violencia o maltrato'}, {v:'infidelidad', l:'Infidelidad'}, {v:'otra', l:'Otra situación / prefiero explicarlo'}]},
      qHijos(),
      {id:'hijos_fuera', type:'choice', label:'¿Tiene hijos/as fuera del matrimonio?', options:YN},
      qAlimFijados, qViven, qDir('su cónyuge'),
    ],
    docs:a => [
      D.cedActor,
      'Acta de matrimonio actualizada (original)',
      ...opt(a, tieneHijos(a), D.partidas),
      ...opt(a, a.hijos_fuera === 'si', 'Partida de nacimiento de los hijos/as fuera del matrimonio actualizada (original)'),
      ...dir(a),
      D.testigos,
      ...opt(a, a.hijos_viven === 'si', 'Copia de su cuenta bancaria'),
      ...opt(a, a.hijos === 'menores', 'Copia de cédula del curador ad-lítem y de 2 insinuadores (familiares)'),
    ],
    sub:a => ({abandono:'Abandono del hogar', violencia:'Violencia o maltrato', infidelidad:'Infidelidad', otra:'Otra causal'}[a.causal] || ''),
  },
  union_disolucion: {
    group:'union', name:'Disolución de unión de hecho', prefix:'UHD',
    desc:'Quiero terminar legalmente una unión de hecho registrada.',
    questions:[
      {id:'reg', type:'choice', label:'¿La unión de hecho está registrada (Registro Civil o notaría)?', help:'Para disolverla se necesita el acta de registro.', options:YNN},
      qHijos(), qAlimFijados, qViven, qBienes,
    ],
    docs:a => [
      'Copia de cédula y certificado de votación, a color, de ambos convivientes',
      'Acta de registro de la unión de hecho actualizada (original)',
      ...opt(a, tieneHijos(a), D.partidas),
      ...opt(a, a.bienes === 'si', 'Documentos que acrediten los bienes adquiridos'),
      ...opt(a, a.hijos_viven === 'si', 'Certificado bancario a su nombre (de cualquier entidad bancaria)'),
      ...opt(a, a.hijos === 'menores', D.curador),
    ],
  },
  union_postmortem: {
    group:'union', name:'Declaratoria de unión de hecho post mortem', prefix:'UHP',
    desc:'Mi pareja falleció y necesito que se reconozca nuestra unión de hecho.',
    questions:[
      {id:'fallec', type:'date', label:'¿En qué fecha falleció su pareja?'},
      {id:'anios', type:'number', label:'¿Cuántos años vivieron juntos?', min:0, max:80},
      qHijos('¿Tuvieron hijos/as?'),
      {id:'menores_tenencia', type:'choice', label:'¿Los hijos/as menores de edad están bajo su cuidado?', showIf:a => a.hijos === 'menores', options:YN},
      qDir('los herederos o familiares de su pareja (la parte demandada)'),
    ],
    docs:a => [
      'Copia de cédula y certificado de votación de la parte actora',
      ...opt(a, tieneHijos(a), D.partidas),
      'Certificado de defunción actualizado (original)',
      'Certificado de datos personales del fallecido/a emitido por el Registro Civil, actualizado (original)',
      ...dir(a),
      D.testigos,
      'Fotos de convivencia familiar u otros documentos que prueben la unión de hecho',
      ...opt(a, a.menores_tenencia === 'si', 'Copia de cédula de un curador ad-lítem y de 2 insinuadores (familiares), con teléfono, ocupación y dirección anotados'),
    ],
  },
  alimentos_demanda: {
    group:'alimentos', name:'Demanda de alimentos', prefix:'ALI',
    desc:'Quiero pedir una pensión de alimentos para mis hijos/as.',
    questions:[
      qNumHijos, qEdades,
      {id:'trabajo_dem', type:'choice', label:'¿La persona a quien va a demandar trabaja?',
       options:[{v:'iess', l:'Sí, con afiliación al IESS / relación de dependencia'}, {v:'indep', l:'Sí, de forma independiente o informal'}, {v:'no', l:'No trabaja'}, {v:'nose', l:'No sé'}]},
      qDir(),
    ],
    docs:a => [
      D.cedActor,
      'Partida de nacimiento de los hijos/as actualizada (original)',
      ...dir(a),
      'Facturas de gastos de los niños/as, certificado de estudios, etc.',
      'Certificado de cuenta bancaria (original)',
      'Opcional: información del demandado/a (n.º de cédula, cuentas bancarias, afiliación al IESS, certificado ATM del vehículo, Registro de la Propiedad, SRI, etc.)',
    ],
  },
  alimentos_demandado: {
    group:'alimentos', name:'Demandado por alimentos', prefix:'DAL',
    desc:'Me llegó una demanda (citación) de pensión de alimentos y necesito defenderme.',
    questions:[
      {id:'citacion', type:'date', label:'¿En qué fecha le citaron (notificaron) con la demanda?',
       help:'Importante: no deben transcurrir más de 10 días después de la citación.',
       note:a => {
         if (!a.citacion) return '';
         const d = daysSince(a.citacion);
         return d > 10
           ? `<div class="alert">Han pasado <b>${d} días</b> desde la citación. El plazo de 10 días podría estar vencido: comuníquese con el Consultorio de inmediato.</div>`
           : `<div class="warn">Han pasado <b>${d} días</b> desde la citación. Le quedan aproximadamente <b>${10 - d} días</b>: elija la cita más próxima posible.</div>`;
       }},
      {id:'otros_hijos', type:'choice', label:'¿Tiene otros hijos/as que dependan de usted (cargas familiares)?', options:YN},
      {id:'dependencia', type:'choice', label:'¿Trabaja en relación de dependencia (con rol de pagos)?', options:YN},
    ],
    docs:a => [
      'Copia de cédula y certificado de votación, a color',
      ...opt(a, a.otros_hijos === 'si', 'Partida de nacimiento de otros hijos/as dependientes (cargas familiares)'),
      'Certificado del IESS (afiliado, no registra afiliación o cesante)',
      ...opt(a, a.dependencia === 'si', 'Últimos 6 roles de pago'),
      'Copia de la demanda',
    ],
    sub:a => a.citacion ? `Citado el ${fmtDate(a.citacion + 'T12:00:00')}` : '',
  },
  visitas: {
    group:'ninez', name:'Régimen de visitas', prefix:'VIS',
    desc:'Quiero que se fijen días para visitar y compartir con mis hijos/as.',
    questions:[
      {id:'rol', type:'choice', label:'¿Usted es…?', options:[{v:'novive', l:'Quien no vive con los niños/as'}, {v:'vive', l:'Quien vive con los niños/as'}]},
      qNumHijos, qEdades, qDir(),
    ],
    docs:a => [
      D.cedActor,
      'Partida de nacimiento de los hijos/as actualizada (original)',
      ...dir(a),
      'Horario determinado de los días en que solicita las visitas',
      'Copia de cédula de tres testigos que hayan presenciado el hecho que se demanda, con teléfono, ocupación y dirección anotados',
    ],
  },
  tenencia: {
    group:'ninez', name:'Tenencia / privación de patria potestad', prefix:'TEN',
    desc:'Quiero la tenencia de mis hijos/as, cambiar una tenencia o pedir la privación de la patria potestad.',
    questions:[
      {id:'ten_tipo', type:'choice', label:'¿Qué necesita?',
       options:[{v:'tenencia', l:'Pedir la tenencia de mis hijos/as'},
                {v:'modificacion', l:'Cambiar una tenencia que ya fue resuelta'},
                {v:'privacion', l:'Que el otro progenitor pierda la patria potestad'}]},
      {id:'motivo', type:'choice', label:'¿Cuál es el motivo principal?',
       options:[{v:'violencia', l:'Violencia o maltrato'}, {v:'abandono', l:'Abandono del hogar o de los hijos/as'},
                {v:'cuidado', l:'Los niños/as ya viven conmigo y quiero formalizarlo'}, {v:'otro', l:'Otro motivo'}]},
      qNumHijos, qEdades, qDir(),
    ],
    docs:a => [
      D.cedActor,
      D.partidas,
      ...dir(a),
      D.testigos,
      'Fotos de convivencia familiar con los menores',
      'Pruebas que pueda agregar (antecedentes de violencia, maltrato, abandono de hogar)',
      ...opt(a, a.ten_tipo === 'modificacion', 'Copia de la resolución de tenencia'),
    ],
    sub:a => ({tenencia:'Tenencia', modificacion:'Modificación de tenencia', privacion:'Privación de patria potestad'}[a.ten_tipo] || ''),
  },
  recuperacion: {
    group:'ninez', name:'Recuperación de menor', prefix:'REC',
    desc:'Otra persona tiene a mi hijo/a y no me lo quiere devolver.',
    questions:[
      {id:'quien', type:'choice', label:'¿Quién tiene actualmente al niño/a?',
       options:[{v:'progenitor', l:'El otro progenitor'}, {v:'familiar', l:'Un familiar'}, {v:'otra', l:'Otra persona'}]},
      {id:'desde', type:'date', label:'¿Desde qué fecha el niño/a no está con usted?'},
      qDir('la persona que tiene al niño/a'),
    ],
    docs:a => [
      'Copia de cédula y certificado de votación, a color, de la parte actora',
      'Partida de nacimiento de los hijos/as actualizada (original)',
      ...dir(a),
    ],
  },
  cesion_pp: {
    group:'ninez', name:'Cesión de patria potestad', prefix:'CPP',
    desc:'Queremos ceder la patria potestad de un hijo/a de común acuerdo.',
    questions:[
      {id:'acuerdo', type:'choice', label:'¿Todas las partes están de acuerdo con la cesión?', options:YNN},
      qNumHijos,
    ],
    docs:a => [
      'Copia de cédula y certificado de votación, a color, de las partes',
      'Partida de nacimiento de los hijos/as actualizada (original)',
    ],
  },
  curador: {
    group:'curador', name:'Curador especial', prefix:'CUR',
    desc:'Necesito que se nombre un curador para representar a mi hijo/a menor de edad en un trámite.',
    questions:[
      {id:'para', type:'text', label:'¿Para qué trámite necesita el curador?', placeholder:'Ej. plan habitacional municipal, herencia…'},
      {id:'curador_tiene', type:'choice', label:'¿Ya tiene una persona de confianza que sería el curador/a?', options:YN},
    ],
    docs:a => [
      'Copia de cédula y certificado de votación, a color, de la parte actora',
      'Copia de cédula del curador y de 2 insinuadores (familiares), con cédula, teléfono, ocupación y dirección anotados',
      'Partida de nacimiento del hijo/a actualizada (original)',
      'Certificado de no poseer bienes de los menores, del Registro de la Propiedad (plan habitacional municipal)',
    ],
    sub:a => a.para || '',
  },
};
Object.keys(CATS).forEach(k => { CATS[k].key = k; CATS[k].color = GROUPS[CATS[k].group].color; CATS[k].area = GROUPS[CATS[k].group].area; });
const typesOf = g => Object.keys(CATS).filter(k => CATS[k].group === g);

/* Preguntas comunes: elegibilidad para el servicio gratuito y seguridad */
const COMMON_QS = [
  {id:'elig_ingresos', type:'choice', label:'¿Cuánto suman aproximadamente los ingresos mensuales de su hogar?',
   help:'El servicio es gratuito: solo califican personas de bajos recursos y grupos de atención prioritaria.',
   options:[{v:'bajo', l:'Menos de un salario básico'}, {v:'medio', l:'Entre uno y dos salarios básicos'}, {v:'alto', l:'Más de dos salarios básicos'}]},
  {id:'elig_prioritario', type:'choice', label:'¿Pertenece a algún grupo de atención prioritaria?',
   help:'Por ejemplo: adulto mayor, persona con discapacidad, mujer embarazada, persona con enfermedad catastrófica o víctima de violencia.',
   options:YN,
   note:a => (a.elig_ingresos === 'alto' && a.elig_prioritario === 'no')
     ? '<div class="warn">Según sus respuestas, es posible que no califique para el servicio gratuito. Puede continuar: el Consultorio verificará su caso.</div>' : ''},
  {id:'elig_trabaja', type:'choice', label:'¿Trabaja actualmente?',
   options:[{v:'dep', l:'Sí, con rol de pagos (relación de dependencia)'}, {v:'indep', l:'Sí, de forma independiente'}, {v:'no', l:'No trabajo'}]},
  {id:'elig_planilla', type:'choice', label:'¿La planilla de luz, agua o teléfono de su casa está a su nombre?', options:YN},
  {id:'seguridad', type:'choice', label:'¿Existe alguna situación de violencia o riesgo para usted o para los niños/as?',
   help:'Si responde que sí, su solicitud se marcará como prioritaria.',
   options:[{v:'si', l:'Sí'}, {v:'no', l:'No'}, {v:'reserva', l:'Prefiero no responder'}],
   note:a => a.seguridad === 'si' ? '<div class="alert"><b>Si usted o los niños/as están en peligro inmediato, llame al ECU 911.</b> Su solicitud será marcada como prioritaria.</div>' : ''},
];

function getQ(cat, id){ return CATS[cat].questions.find(q => q.id === id) || COMMON_QS.find(q => q.id === id); }
function visibleQs(cat, a){ return [...CATS[cat].questions, ...COMMON_QS].filter(q => !q.showIf || q.showIf(a)); }
function answerText(q, v){
  if (v === undefined || v === '') return '—';
  if (q.options){ const o = q.options.find(o => o.v === v); return o ? o.l : v; }
  if (q.type === 'date') return fmtDate(v + 'T12:00:00');
  return String(v);
}
function docSections(cat, a){
  return [
    {title:'Para aplicar al servicio gratuito (traer en sobre manila)', items:GRATUITO(a)},
    {title:'Para su trámite: ' + CATS[cat].name, items:CATS[cat].docs(a)},
  ];
}
function priorityReasons(cat, a){
  const r = [];
  if (a.seguridad === 'si') r.push('El cliente indicó una situación de violencia o riesgo');
  if (cat === 'recuperacion') r.push('Recuperación de menor');
  if (cat === 'alimentos_demandado' && a.citacion){
    const d = daysSince(a.citacion);
    r.push(d > 10 ? `Plazo posiblemente vencido: ${d} días desde la citación` : `Plazo corriendo: ${d} de 10 días desde la citación`);
  }
  return r;
}
const needsEligCheck = a => a.elig_ingresos === 'alto' && a.elig_prioritario !== 'si';
