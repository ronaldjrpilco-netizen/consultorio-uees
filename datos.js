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
/* Datos del Consultorio que ve el cliente al confirmar su cita.
   Complete los que estén vacíos: si un campo queda vacío, simplemente no se muestra. */
const CONSULTORIO = {
  nombre:     'Consultorio Jurídico Gratuito UEES',
  direccion:  '',   // Ej. 'Av. ..., Edificio ..., planta baja'
  referencia: '',   // Ej. 'Frente a ...'
  mapa:       '',   // Link de Google Maps (en Google Maps: Compartir > Copiar enlace)
  telefono:   '',   // Ej. '04 000 0000'
  whatsapp:   '',   // Solo números con código de país, ej. '593990000000'
  correo:     '',   // Correo para ejercer derechos de protección de datos
};
const DIAS_ES =['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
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
/* hijos en común: solo los hijos/as que tuvieron juntos las dos personas del trámite */
const qHijos = (pareja = 'su cónyuge') => ({id:'hijos', type:'choice',
  label:`¿Usted y ${pareja} tienen hijos/as en común?`,
  help:`Cuente solo los hijos/as que tuvieron juntos, usted y ${pareja}. Si alguno de los dos tiene hijos/as con otra persona, no los cuente aquí.`,
  info:'Si tienen hijos/as menores de edad, el juez también debe decidir con quién vivirán, cuánto será la pensión de alimentos y cómo serán las visitas. Por eso, según su respuesta, le pediremos algunos documentos más (por ejemplo, las partidas de nacimiento).',
  options:[{v:'menores', l:'Sí, y al menos uno es menor de edad', d:'Al menos uno de los hijos/as en común tiene menos de 18 años.'},
           {v:'mayores', l:'Sí, pero todos son mayores de edad', d:'Todos los hijos/as en común tienen 18 años o más.'},
           {v:'no', l:'No tenemos hijos/as en común', d:'No tuvimos hijos/as juntos (aunque alguno tenga hijos/as con otra persona).'}]});
const qAlimFijados = {id:'alim_fijados', type:'choice', label:'¿Un juez ya fijó una pensión de alimentos para esos hijos/as?', showIf:a => a.hijos === 'menores',
  info:'Si ya existe una pensión aprobada por un juez, se mantiene. Si todavía no existe, se debe acordar o pedir dentro de este trámite.', options:YNN};
const qViven = {id:'hijos_viven', type:'choice', label:'¿Los hijos/as viven con usted?', showIf:a => a.hijos === 'menores' && a.alim_fijados !== 'si',
  info:'La persona que vive con los hijos/as es quien recibe la pensión de alimentos. Por eso, si viven con usted, le pediremos un certificado de su cuenta bancaria, donde se depositará el dinero.', options:YN};
const qBienes = {id:'bienes', type:'choice', label:'¿Compraron bienes juntos mientras estuvieron casados o unidos? (casa, terreno, vehículo)',
  info:'Lo que se compra durante el matrimonio o la unión de hecho, por lo general, pertenece a los dos y luego se debe repartir. Si tienen bienes, le pediremos los documentos que lo prueben (escrituras, matrícula del vehículo, etc.).', options:YNN};
const qDir = (who = 'la persona a quien va a demandar') => ({id:'dir', type:'choice', label:`¿Conoce la dirección exacta donde vive ${who}?`,
  help:'La necesitamos para que el juzgado le avise oficialmente de la demanda (citación).',
  info:'Si conoce la dirección, solo le pediremos un croquis y fotos de la casa. Si no la conoce, no se preocupe: le indicaremos qué solicitudes debe hacer a algunas instituciones para buscarla, y si no aparece, se le avisa por la prensa.', options:YN});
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
    info:'Los dos esposos están de acuerdo en terminar el matrimonio y en cómo quedarán los hijos/as y los bienes. Es el trámite más rápido y sencillo.',
    questions:[qHijos('su cónyuge'), qAlimFijados, qViven, qBienes],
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
    info:'Usted quiere divorciarse, pero su esposo/a no acepta o no se puede llegar a un acuerdo. Un juez decide después de escuchar a los dos y de revisar las pruebas (por ejemplo, testigos).',
    questions:[
      {id:'causal', type:'choice', label:'¿Cuál es la situación principal?', help:'Elija la que mejor describa su caso. Un practicante lo revisará con usted.',
       options:[{v:'abandono', l:'Abandono del hogar'}, {v:'violencia', l:'Violencia o maltrato'}, {v:'infidelidad', l:'Infidelidad'}, {v:'otra', l:'Otra situación / prefiero explicarlo'}]},
      qHijos('su cónyuge'),
      {id:'hijos_fuera', type:'choice', label:'¿Usted o su cónyuge tienen hijos/as con otra persona (fuera del matrimonio)?',
       help:'Son hijos/as que no son de los dos, sino de uno de ustedes con otra pareja.', options:YN},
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
    info:'La unión de hecho es cuando dos personas viven juntas como pareja sin estar casadas. Si la unión está inscrita, para terminarla de forma legal hay que hacer este trámite, parecido a un divorcio.',
    questions:[
      {id:'reg', type:'choice', label:'¿La unión de hecho está registrada (Registro Civil o notaría)?', help:'Para disolverla se necesita el acta de registro.', options:YNN},
      qHijos('su conviviente'), qAlimFijados, qViven, qBienes,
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
    info:'«Post mortem» significa «después de la muerte». Si su pareja falleció y no estaban casados, puede pedir que un juez reconozca que vivieron juntos como pareja. Esto sirve, por ejemplo, para heredar o cobrar beneficios.',
    questions:[
      {id:'fallec', type:'date', label:'¿En qué fecha falleció su pareja?'},
      {id:'anios', type:'number', label:'¿Cuántos años vivieron juntos?', min:0, max:80},
      qHijos('su pareja fallecida'),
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
    info:'La pensión de alimentos es el dinero que el padre o la madre que no vive con los hijos/as debe pagar cada mes. No es solo para comida: también cubre estudios, salud, ropa y vivienda.',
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
    info:'Si le notificaron que alguien pide una pensión de alimentos en su contra, tiene un plazo corto para responder ante el juez. Le ayudamos a preparar su defensa y a que la pensión sea justa según lo que usted gana.',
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
    info:'El régimen de visitas es un calendario que aprueba el juez para que el padre o la madre que no vive con los hijos/as pueda verlos y compartir con ellos en días y horas fijos.',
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
    info:'La tenencia decide con quién viven los hijos/as y quién los cuida a diario. La patria potestad son los derechos y deberes de los padres (cuidar, educar, representar). Perder la patria potestad es una medida grave por abandono, maltrato u otras causas serias.',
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
    info:'Si otra persona (incluso el otro padre o un familiar) retiene a su hijo/a sin derecho y no lo quiere devolver, se puede pedir al juez que ordene que vuelva con usted. Este caso se atiende con prioridad.',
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
    info:'Ceder la patria potestad es entregar voluntariamente los derechos y deberes de padre o madre sobre un hijo/a a otra persona, de común acuerdo y con aprobación del juez.',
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
    info:'Un curador es una persona adulta de confianza que el juez nombra para representar a un niño/a en un trámite específico (por ejemplo, una herencia o un plan de vivienda) cuando los padres no pueden hacerlo.',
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
/* "¿Por qué le preguntamos esto?" para las preguntas propias de cada trámite */
const INFO_Q = {
  causal:'Cuando el otro cónyuge no está de acuerdo, la ley pide explicar el motivo del divorcio (lo que se llama «causal»). No se preocupe si no está seguro: el practicante lo revisará con usted.',
  hijos_fuera:'Esos hijos/as también tienen derecho a pensión y se deben tomar en cuenta en el trámite.',
  reg:'Para terminar una unión de hecho de forma legal, primero debe estar inscrita. Si no lo sabe, no hay problema: lo revisaremos en la cita.',
  fallec:'La fecha del fallecimiento sirve para calcular los plazos del trámite.',
  anios:'Por lo general, la ley pide que la pareja haya vivido junta de forma estable durante al menos dos años.',
  menores_tenencia:'Si los niños/as están a su cargo, se debe nombrar un curador que los represente en el juicio.',
  hijos_num:'Nos ayuda a calcular y organizar lo que se pedirá para cada hijo/a.',
  hijos_edades:'Las edades influyen en el monto de la pensión y en las decisiones del juez.',
  trabajo_dem:'Si la otra persona tiene un trabajo formal, es más fácil probar cuánto gana y descontar la pensión directamente de su sueldo.',
  citacion:'Desde el día de la citación usted tiene un plazo corto para responder. Si se vence, el juicio puede seguir sin escuchar su versión.',
  otros_hijos:'Si otros hijos/as dependen de usted, el juez lo toma en cuenta para que la pensión sea justa.',
  dependencia:'Los roles de pago prueban cuánto gana realmente, para que la pensión se calcule de forma correcta.',
  rol:'Según viva o no con los niños/as, el trámite se plantea de forma distinta.',
  ten_tipo:'Cada opción es un trámite diferente y necesita documentos distintos.',
  motivo:'El motivo ayuda al practicante a saber qué pruebas debe preparar.',
  quien:'Nos ayuda a saber contra quién se presenta el pedido ante el juez.',
  desde:'Mientras más tiempo pase, más urgente es el caso. Estos casos se atienden con prioridad.',
  acuerdo:'La cesión solo se puede hacer si todas las personas involucradas están de acuerdo.',
  para:'El juez nombra al curador solo para un trámite específico; por eso necesitamos saber cuál es.',
  curador_tiene:'El curador debe ser un adulto de confianza, por ejemplo un familiar. Si no tiene a alguien, se lo explicaremos en la cita.',
};
Object.values(CATS).forEach(c => c.questions.forEach(q => { if (!q.info && INFO_Q[q.id]) q.info = INFO_Q[q.id]; }));

/* Explicación sencilla de cada opción de respuesta (pregunta → opción → texto) */
const OPT_D = {
  alim_fijados:{si:'Un juez ya aprobó una pensión para esos hijos/as.', no:'Nunca se ha pedido una pensión ante un juez.', nose:'No está seguro/a. Lo revisaremos en la cita.'},
  hijos_viven:{si:'Los hijos/as viven en su casa y usted los cuida a diario.', no:'Viven con el otro padre o madre, o con otra persona.'},
  bienes:{si:'Compraron juntos una casa, un terreno, un vehículo u otro bien de valor.', no:'No compraron bienes de valor juntos.', nose:'No está seguro/a. El practicante lo revisará con usted.'},
  dir:{si:'Sabe la calle, manzana y villa, o referencias claras de dónde vive.', no:'No sabe dónde vive o se mudó. Le indicaremos cómo buscar la dirección.'},
  causal:{abandono:'Su cónyuge se fue de la casa y dejó de vivir con usted.', violencia:'Hubo golpes, insultos, amenazas u otro maltrato hacia usted o los hijos/as.',
          infidelidad:'Su cónyuge tuvo una relación con otra persona.', otra:'Es otra razón, o prefiere contarla en persona.'},
  hijos_fuera:{si:'Usted o su cónyuge tienen hijos/as con otra pareja.', no:'Ninguno de los dos tiene hijos/as con otras personas.'},
  reg:{si:'La unión se inscribió en el Registro Civil o en una notaría y hay un documento que lo prueba.', no:'Vivieron juntos, pero nunca la inscribieron.', nose:'No sabe si la inscribieron.'},
  menores_tenencia:{si:'Los niños/as viven con usted y usted los cuida.', no:'Viven con un familiar o con otra persona.'},
  trabajo_dem:{iess:'Trabaja para una empresa o institución y le descuentan el seguro social.', indep:'Tiene su propio negocio, trabaja por su cuenta o hace trabajos ocasionales.',
               no:'No tiene trabajo actualmente.', nose:'No sabe si trabaja ni dónde.'},
  otros_hijos:{si:'Tiene otros hijos/as u otros familiares que dependen de su dinero.', no:'No tiene otras personas que dependan de usted.'},
  dependencia:{si:'Trabaja para un empleador que le paga un sueldo fijo cada mes.', no:'Trabaja por su cuenta, de forma ocasional, o no trabaja.'},
  rol:{novive:'Los niños/as viven con el otro padre o madre y usted quiere verlos con regularidad.', vive:'Los niños/as viven con usted y quiere que se fije un horario de visitas para el otro padre o madre.'},
  ten_tipo:{tenencia:'Quiere que el juez decida que los hijos/as vivan con usted.', modificacion:'Un juez ya decidió la tenencia y usted quiere que se cambie.',
            privacion:'Quiere que el otro padre o madre pierda sus derechos sobre los hijos/as por una causa grave.'},
  motivo:{violencia:'Golpes, insultos, amenazas u otro maltrato hacia los niños/as o hacia usted.', abandono:'El otro padre o madre dejó de cuidar o de apoyar a los hijos/as.',
          cuidado:'Usted ya cuida a los niños/as y quiere que sea oficial ante un juez.', otro:'Es otra razón; puede contarla en el relato.'},
  quien:{progenitor:'El padre o la madre del niño/a.', familiar:'Un abuelo/a, tío/a u otro pariente.', otra:'Una persona que no es de la familia.'},
  acuerdo:{si:'Los padres y quien recibirá la patria potestad están de acuerdo.', no:'Alguna de las personas no está de acuerdo.', nose:'Todavía no lo han conversado.'},
  curador_tiene:{si:'Conoce a un adulto de confianza (por ejemplo, un familiar) que puede ser el curador.', no:'Todavía no tiene a nadie. Le orientaremos en la cita.'},
  elig_ingresos:{bajo:'Todo el dinero que entra a su casa al mes no llega a un salario básico.', medio:'Entre todos en su casa ganan de uno a dos salarios básicos al mes.',
                 alto:'Entre todos en su casa ganan más de dos salarios básicos al mes.'},
  elig_prioritario:{si:'Usted pertenece a alguno de esos grupos.', no:'No pertenece a ninguno de esos grupos.'},
  elig_trabaja:{dep:'Tiene un empleador y recibe un rol de pagos cada mes.', indep:'Trabaja por su cuenta: negocio propio, ventas, servicios u oficios.', no:'No tiene trabajo actualmente.'},
  elig_planilla:{si:'La factura de luz, agua o teléfono sale a su nombre.', no:'Sale a nombre de otra persona: un familiar, el dueño de la casa, etc.'},
  seguridad:{si:'Usted o los niños/as sufren golpes, amenazas o insultos, o corren peligro.', no:'No hay violencia ni peligro.', reserva:'Prefiere hablarlo en persona durante la cita.'},
};
const typesOf = g =>Object.keys(CATS).filter(k => CATS[k].group === g);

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

COMMON_QS.forEach(q => { q.info = {
  elig_ingresos:'Le preguntamos para saber si usted califica para el servicio gratuito del Consultorio. Sus respuestas son confidenciales.',
  elig_prioritario:'Las personas de estos grupos tienen atención preferente según la Constitución del Ecuador.',
  elig_trabaja:'Si trabaja, le pediremos un certificado de trabajo o rol de pagos para comprobar sus ingresos.',
  elig_planilla:'La planilla sirve para comprobar dónde vive. Si está a nombre de otra persona (por ejemplo, un familiar o el dueño de casa), solo necesitará una carta firmada por esa persona.',
  seguridad:'Así sabemos si debemos atenderle primero. Puede contarnos más en el relato o en su cita.',
}[q.id]; });
/* Aplica las explicaciones de cada opción (se copia la lista porque Sí/No se comparte entre preguntas) */
[...Object.values(CATS).flatMap(c => c.questions), ...COMMON_QS].forEach(q => {
  if (q.options && OPT_D[q.id]) q.options = q.options.map(o => ({...o, d: o.d || OPT_D[q.id][o.v]}));
});

/* =========================================================
   Glosario: palabras jurídicas explicadas en lenguaje sencillo.
   En la página se subrayan y, al tocarlas, se muestra su significado.
   ========================================================= */
const GLOSARIO = [
  {k:'Cónyuge', re:'cónyuges?', t:'La persona con la que usted está casado/a legalmente: su esposo o esposa.'},
  {k:'Conviviente', re:'convivientes?', t:'La pareja con la que vive sin estar casados, en una unión de hecho.'},
  {k:'Hijos/as en común', re:'hijos/as en común', t:'Los hijos/as que tuvieron juntos las dos personas del trámite (no los que alguno tenga con otra pareja).'},
  {k:'Unión de hecho', re:'uni[oó]n(?:es)? de hecho', t:'Cuando dos personas viven juntas como pareja, de forma estable, sin haberse casado. La ley les da derechos parecidos a los del matrimonio.'},
  {k:'Post mortem', re:'post mortem', t:'Significa «después de la muerte». Se usa cuando la pareja ya falleció.'},
  {k:'Mutuo consentimiento', re:'mutuo consentimiento|común acuerdo|mutuo acuerdo', t:'Que las dos personas están de acuerdo.'},
  {k:'Contencioso (litigioso)', re:'contencioso|litigioso', t:'Cuando una de las partes no está de acuerdo y un juez decide después de escuchar a las dos partes y revisar las pruebas.'},
  {k:'Pensión de alimentos', re:'pensi[oó]n(?:es)? de alimentos', t:'Dinero que el padre o la madre que no vive con los hijos/as paga cada mes para cubrir lo que necesitan: comida, estudios, salud, ropa y vivienda.'},
  {k:'Tenencia', re:'tenencia', t:'Decide con cuál de los padres viven los hijos/as y quién los cuida en el día a día.'},
  {k:'Régimen de visitas', re:'régimen de visitas', t:'Calendario aprobado por el juez para que el padre o la madre que no vive con los hijos/as pueda verlos en días y horas fijos.'},
  {k:'Patria potestad', re:'patria potestad', t:'Los derechos y deberes de los padres sobre sus hijos/as menores: cuidarlos, educarlos, representarlos y administrar sus bienes.'},
  {k:'Privación', re:'privaci[oó]n', t:'Quitar un derecho por decisión del juez. La privación de la patria potestad se da por causas graves, como abandono o maltrato.'},
  {k:'Ceder (cesión)', re:'cesi[oó]n|ceder', t:'Entregar voluntariamente un derecho a otra persona.'},
  {k:'Curador', re:'curador(?:/a|a)?(?: ad-lítem| especial)?', t:'Persona adulta de confianza que el juez nombra para representar y defender a un niño/a en un trámite concreto, cuando los padres no pueden hacerlo.'},
  {k:'Insinuadores', re:'insinuadores', t:'Dos familiares del niño/a (por ejemplo, abuelos o tíos) que proponen al juez a la persona que será el curador.'},
  {k:'Parte actora', re:'parte actora', t:'La persona que presenta la demanda, es decir, quien inicia el juicio.'},
  {k:'Demandado/a', re:'demandad[oa](?:/a)?s?', t:'La persona contra quien se presenta la demanda: la otra parte del juicio.'},
  {k:'Demanda', re:'demandar|demanda', t:'El escrito que se presenta ante el juez para pedirle algo, por ejemplo una pensión o un divorcio.'},
  {k:'Citación', re:'citaci[oó]n|citar(?:on)?', t:'El aviso oficial del juzgado que le informa a una persona que hay una demanda en su contra. Desde ese día empiezan a correr los plazos para responder.'},
  {k:'Herederos', re:'herederos', t:'Familiares que por ley reciben los bienes de una persona que falleció, como hijos, padres o hermanos.'},
  {k:'Cargas familiares', re:'cargas familiares', t:'Personas que dependen económicamente de usted, como hijos/as menores o padres adultos mayores.'},
  {k:'Relación de dependencia', re:'relación de dependencia', t:'Trabajar para un empleador que le paga un sueldo fijo y lo afilia al IESS.'},
  {k:'Rol de pagos', re:'rol(?:es)? de pagos?', t:'Documento que entrega el empleador cada mes, donde consta cuánto gana el trabajador y sus descuentos.'},
  {k:'IESS', re:'IESS', t:'Instituto Ecuatoriano de Seguridad Social. Su certificado indica si usted está afiliado (aporta), si ya no aporta (cesante) o si nunca estuvo afiliado. Se obtiene gratis en la página web del IESS.'},
  {k:'Salario básico', re:'salarios? básicos?', t:'El sueldo mínimo mensual que fija el Gobierno cada año (Salario Básico Unificado).'},
  {k:'Atención prioritaria', re:'grupos? de atención prioritaria', t:'Personas que la Constitución protege de forma especial: adultos mayores, niños/as, mujeres embarazadas, personas con discapacidad o enfermedades graves y víctimas de violencia, entre otras.'},
  {k:'Enfermedad catastrófica', re:'enfermedad catastrófica', t:'Enfermedad grave y de tratamiento costoso, como cáncer, insuficiencia renal o VIH.'},
  {k:'Planilla de servicios básicos', re:'planilla(?: de servicios básicos)?', t:'La factura mensual de luz, agua o teléfono. Sirve para comprobar dónde vive usted.'},
  {k:'Certificado de honorabilidad', re:'certificados? de honorabilidad', t:'Una carta sencilla en la que una persona que le conoce declara que usted es una persona honrada. Debe llevar la firma, el número de cédula y el teléfono de quien la escribe.'},
  {k:'Partida de nacimiento', re:'partidas? de nacimiento', t:'Documento del Registro Civil que prueba el nacimiento de una persona y quiénes son sus padres.'},
  {k:'Acta de matrimonio', re:'acta de matrimonio', t:'Documento del Registro Civil que prueba que dos personas están casadas.'},
  {k:'Acta de registro', re:'acta de registro', t:'Documento que prueba que la unión de hecho fue inscrita en el Registro Civil o en una notaría.'},
  {k:'Certificado de defunción', re:'certificado de defunción', t:'Documento del Registro Civil que prueba que una persona falleció.'},
  {k:'Certificado de votación', re:'certificado de votación', t:'La papeleta que le entregan cuando vota en las elecciones.'},
  {k:'Original', re:'original', t:'El documento auténtico que entrega la institución, no una fotocopia.'},
  {k:'Actualizado/a', re:'actualizad[oa]s?', t:'Sacado recientemente en la institución que lo emite, no una copia antigua.'},
  {k:'Testigos', re:'testigos', t:'Personas que conocen de primera mano lo que usted cuenta (lo vieron o lo vivieron de cerca) y pueden declararlo ante el juez.'},
  {k:'Croquis', re:'croquis', t:'Un dibujo sencillo de cómo llegar a la casa, con nombres de calles y puntos de referencia.'},
  {k:'DINARDAP', re:'DINARDAP', t:'Dirección Nacional de Registros Públicos: institución que guarda datos de las personas, como direcciones registradas.'},
  {k:'Publicaciones por la prensa', re:'publicaciones por la prensa', t:'Cuando no se sabe dónde vive la otra persona, se le avisa de la demanda publicando un aviso en el periódico.'},
  {k:'Registro de la Propiedad', re:'Registro de la Propiedad', t:'Oficina donde se inscriben las casas y terrenos. Allí se pide el certificado de bienes.'},
  {k:'Certificado ATM', re:'certificado ATM', t:'Certificado de la Agencia de Tránsito Municipal de Guayaquil que muestra si una persona tiene vehículos a su nombre.'},
  {k:'SRI', re:'SRI', t:'Servicio de Rentas Internas: indica si una persona declara ingresos o tiene un negocio registrado.'},
  {k:'Progenitor', re:'progenitor(?:es)?', t:'El padre o la madre.'},
  {k:'Bienes', re:'bienes', t:'Cosas de valor que tiene una persona a su nombre, como una casa, un terreno o un vehículo.'},
  {k:'Resolución', re:'resolución', t:'La decisión escrita de un juez en un caso.'},
  {k:'Sobre manila', re:'sobre manila', t:'Sobre de papel color café, tamaño oficio, que se vende en papelerías.'},
  {k:'Certificado bancario', re:'certificado bancario|certificado de cuenta bancaria|cuenta bancaria', t:'Documento del banco que confirma que usted tiene una cuenta a su nombre. Allí se depositará la pensión.'},
];
GLOSARIO.forEach(g => { g.rx = new RegExp('^(?:' + g.re + ')$', 'iu'); });
const GLOSARIO_RX = new RegExp('(^|[^\\p{L}/])(' + GLOSARIO.map(g => g.re).join('|') + ')(?=[^\\p{L}]|$)', 'giu');
const termino = palabra => GLOSARIO.find(g => g.rx.test(palabra));
/* Términos del glosario que aparecen en uno o varios textos (sin repetir) */
function terminosEn(...textos){
  const out = [];
  textos.filter(Boolean).forEach(t => String(t).replace(GLOSARIO_RX, (m, p, w) => { const g = termino(w); if (g && !out.includes(g)) out.push(g); return m; }));
  return out;
}
/* Subraya los términos en un texto YA escapado con esc() */
const marcar = html => String(html).replace(GLOSARIO_RX, (m, p, w) => {
  const g = termino(w); return g ? `${p}<span class="term" data-term="${GLOSARIO.indexOf(g)}" title="${esc(g.t)}">${w}</span>` : m;
});

/* Para qué sirve cada documento (se revisa en orden: el primero que coincide) */
const DOC_USO = [
  [/testigos/i, 'Los testigos ayudan a probar ante el juez lo que usted cuenta.'],
  [/curador/i, 'Con estos datos el juez nombra al curador que representará al niño/a en el trámite.'],
  [/carta firmada/i, 'Reemplaza a la planilla cuando no está a su nombre: confirma que usted vive en esa casa.'],
  [/planilla/i, 'Comprueba dónde vive usted.'],
  [/no poseer bienes/i, 'Prueba que los niños/as no tienen casas ni terrenos a su nombre (lo piden en el plan habitacional).'],
  [/certificado de trabajo|roles? de pago/i, 'Comprueba cuánto gana. Sirve para saber si califica para el servicio gratuito o para calcular la pensión.'],
  [/IESS/, 'Muestra si usted está afiliado al seguro social, es decir, si tiene un trabajo formal.'],
  [/honorabilidad/i, 'Respalda que usted es una persona honrada. El Consultorio lo pide para dar el servicio gratuito.'],
  [/fuera del matrimonio/i, 'Prueba la existencia de esos hijos/as, que también deben tomarse en cuenta.'],
  [/partida de nacimiento/i, 'Prueba quiénes son los hijos/as y quiénes son sus padres.'],
  [/acta de matrimonio/i, 'Prueba que están casados. Sin ella no se puede tramitar el divorcio.'],
  [/acta de registro/i, 'Prueba que la unión de hecho existe y está inscrita.'],
  [/acrediten los bienes/i, 'Sirven para saber qué bienes tienen y cómo se van a repartir (escrituras, matrícula del vehículo, etc.).'],
  [/bancari/i, 'Es la cuenta donde se depositará la pensión de alimentos.'],
  [/dirección completa/i, 'Permite que el juzgado encuentre y avise oficialmente (cite) a la otra persona.'],
  [/solicitudes dirigidas/i, 'Prueban que usted buscó la dirección de la otra persona. Si no aparece, se le avisa publicando en la prensa.'],
  [/defunción/i, 'Prueba que su pareja falleció.'],
  [/datos personales del fallecido/i, 'Muestra el estado civil y los datos registrados de su pareja fallecida.'],
  [/fotos de convivencia/i, 'Ayudan a probar que vivieron juntos como familia.'],
  [/facturas/i, 'Muestran cuánto se gasta en los niños/as, para calcular una pensión justa.'],
  [/información del demandado/i, 'Ayuda a probar cuánto gana o qué bienes tiene la otra persona. No es obligatorio.'],
  [/copia de la demanda/i, 'Permite que el practicante revise qué le están pidiendo y prepare su defensa.'],
  [/horario determinado/i, 'Indica los días y horas en que usted propone ver a sus hijos/as.'],
  [/pruebas/i, 'Respaldan lo que usted cuenta: denuncias, certificados médicos, mensajes, fotos, etc.'],
  [/resolución de tenencia/i, 'Muestra lo que el juez decidió antes, para poder pedir que se cambie.'],
  [/cédula/i, 'Sirve para identificar a las personas que participan en el trámite.'],
];
const usoDoc = d => (DOC_USO.find(([rx]) => rx.test(d)) || [null, ''])[1];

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
