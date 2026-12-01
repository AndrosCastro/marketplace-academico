// Datos de demostración para la Feria del Ingenio.
// Ejecutar: npm run db:seed  (requiere SEED_DEMO_PASSWORD y SEED_EQUIPO_PASSWORD en el entorno/.env)
import { PrismaClient, type EstadoSolicitud } from "@prisma/client";
import bcrypt from "bcryptjs";
import { readFileSync, existsSync } from "node:fs";

// Carga .env sin dependencias externas
if (existsSync(".env")) {
  for (const linea of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m && process.env[m[1]!] === undefined) process.env[m[1]!] = m[2];
  }
}

const prisma = new PrismaClient();

const CATEGORIAS = [
  ["Programación", "programacion", "💻", "Python, Java, C#, web, bases de datos y lógica."],
  ["Matemáticas", "matematicas", "📐", "Cálculo, álgebra, estadística y matemática discreta."],
  ["Asesoría de proyectos", "proyectos", "🎓", "Acompañamiento y revisión de proyectos universitarios."],
  ["Idiomas", "idiomas", "🌎", "Inglés, francés y preparación de exámenes."],
  ["Edición de video", "video", "🎬", "Premiere, CapCut, DaVinci y producción audiovisual."],
  ["Diseño gráfico", "diseno", "🎨", "Canva, Illustrator, Figma, logotipos y afiches."],
  ["Ingeniería y AutoCAD", "ingenieria", "📏", "AutoCAD, Civil 3D, construcción e hidráulica."],
  ["Presentaciones", "presentaciones", "📊", "Diapositivas, oratoria y defensa de proyectos."],
  ["Ciencias", "ciencias", "🧪", "Física, química y biología."],
  ["Otros", "otros", "✨", "Todo lo demás que la comunidad sabe hacer."],
] as const;

const ESTUDIANTES = [
  { correo: "ana@marketplace.test", nombre: "Ana Lucía Reyes", carrera: "Ingeniería en Computación", habilidades: "Python, Java, SQL, Estructuras de datos", descripcion: "Monitora de Programación I. Me encanta explicar con ejemplos y ejercicios prácticos.", contacto: "+504 9811-2233" },
  { correo: "carlos@marketplace.test", nombre: "Carlos Mejía", carrera: "Ingeniería Civil", habilidades: "AutoCAD, Civil 3D, Hidráulica, Topografía", descripcion: "Practicante en una constructora del Valle de Sula. Te ayudo a entender planos y modelado.", contacto: "+504 3344-5566" },
  { correo: "sofia@marketplace.test", nombre: "Sofía Paz", carrera: "Licenciatura en Lenguas Extranjeras", habilidades: "Inglés, Francés, TOEFL, Conversación", descripcion: "Nivel C1 de inglés. Clases dinámicas de conversación y preparación de TOEFL.", contacto: "+504 9900-1122" },
  { correo: "diego@marketplace.test", nombre: "Diego Fernández", carrera: "Diseño Gráfico", habilidades: "Illustrator, Figma, Canva, Premiere", descripcion: "Diseñador freelance. Hago identidad visual, afiches y edición de video para eventos.", contacto: "+504 8877-6655" },
  { correo: "valeria@marketplace.test", nombre: "Valeria Castillo", carrera: "Ingeniería Industrial", habilidades: "Cálculo, Estadística, Excel, Álgebra lineal", descripcion: "Tutora de Cálculo I y II desde hace dos años. Paciencia garantizada.", contacto: "+504 9555-4433" },
  { correo: "jose@marketplace.test", nombre: "José Martínez", carrera: "Administración de Empresas", habilidades: "Presentaciones, Oratoria, PowerPoint", descripcion: "Ganador del concurso de oratoria UTH 2025. Te preparo para tu defensa.", contacto: "+504 3222-1100" },
];

type Svc = [correo: string, cat: string, titulo: string, desc: string, precio: number, unidad: "HORA" | "SERVICIO", modalidad: "PRESENCIAL" | "VIDEOCONFERENCIA" | null, horario: string];
const SERVICIOS: Svc[] = [
  ["ana@marketplace.test", "programacion", "Tutoría de Python desde cero", "Aprende variables, condicionales, ciclos, funciones y listas con ejercicios reales. Ideal para Programación I y lógica. Incluye material en PDF y retos semanales.", 150, "HORA", "VIDEOCONFERENCIA", "Lunes a jueves, 6:00–9:00 p. m."],
  ["ana@marketplace.test", "programacion", "Repaso de SQL y bases de datos para parciales", "Consultas SELECT, JOIN, GROUP BY, subconsultas y normalización. Practicamos con una base de datos real y resolvemos dudas de tu guía.", 180, "HORA", null, "Fines de semana"],
  ["ana@marketplace.test", "proyectos", "Revisión de código de tu proyecto de clase", "Reviso tu repositorio, te explico errores, buenas prácticas y cómo organizar el código. No hago el proyecto por ti: te acompaño para que lo entiendas.", 300, "SERVICIO", "VIDEOCONFERENCIA", "Entrega en 48 horas"],
  ["carlos@marketplace.test", "ingenieria", "Clases de AutoCAD 2D y 3D", "Comandos básicos, capas, cotas, bloques e impresión de planos. Luego pasamos a modelado 3D. Llevo laptop con licencia educativa si es presencial.", 200, "HORA", "PRESENCIAL", "Sábados 8:00 a. m.–12:00 m."],
  ["carlos@marketplace.test", "ingenieria", "Asesoría en sistemas hidráulicos", "Te explico conceptos de hidráulica de canales y tuberías aplicados al Valle de Sula, con ejemplos de obras reales y ejercicios tipo examen.", 220, "HORA", "PRESENCIAL", "Martes y jueves por la tarde"],
  ["sofia@marketplace.test", "idiomas", "Conversación en inglés (nivel intermedio)", "Sesiones 100 % en inglés para ganar fluidez y confianza. Temas de la vida diaria, entrevistas de trabajo y presentaciones académicas.", 160, "HORA", "VIDEOCONFERENCIA", "Todos los días, 7:00–9:00 p. m."],
  ["sofia@marketplace.test", "idiomas", "Preparación para el TOEFL ITP", "Estrategias para listening, structure y reading. Simulacros cronometrados y retroalimentación personalizada.", 250, "HORA", null, "A convenir"],
  ["diego@marketplace.test", "diseno", "Diseño de logotipo e identidad para tu emprendimiento", "Incluye 3 propuestas, 2 rondas de cambios, manual básico de marca y archivos en PNG, SVG y PDF.", 900, "SERVICIO", "VIDEOCONFERENCIA", "Entrega en 5 días"],
  ["diego@marketplace.test", "video", "Edición de video para eventos y redes", "Edición de videos de hasta 5 minutos con subtítulos, música libre de derechos y corrección de color.", 600, "SERVICIO", null, "Entrega en 3 días"],
  ["diego@marketplace.test", "diseno", "Taller de Canva para presentaciones", "Aprende a diseñar diapositivas y afiches profesionales en Canva en una sola sesión práctica.", 120, "HORA", "PRESENCIAL", "Viernes por la tarde"],
  ["valeria@marketplace.test", "matematicas", "Tutoría de Cálculo I: límites y derivadas", "Repasamos límites, continuidad, reglas de derivación y aplicaciones. Resolvemos ejercicios de guías y parciales anteriores.", 170, "HORA", "PRESENCIAL", "Lunes, miércoles y viernes"],
  ["valeria@marketplace.test", "matematicas", "Estadística para ingenieros", "Probabilidad, distribuciones, intervalos de confianza y pruebas de hipótesis con Excel y ejemplos de la carrera.", 190, "HORA", "VIDEOCONFERENCIA", "A convenir"],
  ["jose@marketplace.test", "presentaciones", "Preparación para la defensa de tu proyecto", "Ensayamos tu presentación, mejoramos tus diapositivas y practicamos preguntas difíciles del jurado. Ideal antes de la Feria del Ingenio.", 250, "SERVICIO", "PRESENCIAL", "A convenir"],
  ["jose@marketplace.test", "presentaciones", "Diapositivas profesionales en PowerPoint", "Convierto tu contenido en una presentación clara y visual con plantilla a la medida. Tú pones las ideas, yo el diseño.", 350, "SERVICIO", "VIDEOCONFERENCIA", "Entrega en 48 horas"],
];

// [servicio (índice), cliente, estado final, calificación?, comentario?]
const HISTORIAL: [number, string, EstadoSolicitud, number?, string?][] = [
  [0, "carlos@marketplace.test", "COMPLETADA", 5, "Ana explica súper claro. Pasé Programación I gracias a sus tutorías."],
  [0, "sofia@marketplace.test", "COMPLETADA", 5, "Muy paciente y con buenos ejercicios."],
  [1, "valeria@marketplace.test", "COMPLETADA", 4, "Buen repaso de JOINs, me hubiera gustado más tiempo."],
  [3, "ana@marketplace.test", "COMPLETADA", 5, "Carlos domina AutoCAD. Muy recomendado."],
  [4, "jose@marketplace.test", "COMPLETADA", 4, "Me ayudó a entender hidráulica para el parcial."],
  [5, "diego@marketplace.test", "COMPLETADA", 5, "Sesiones muy entretenidas, mejoré mi fluidez."],
  [7, "jose@marketplace.test", "COMPLETADA", 5, "El logo quedó increíble. Cumplió en tiempo."],
  [8, "valeria@marketplace.test", "COMPLETADA", 3, "Buen trabajo pero tardó un día más de lo acordado."],
  [10, "ana@marketplace.test", "COMPLETADA", 5, "La mejor tutora de cálculo."],
  [10, "diego@marketplace.test", "COMPLETADA", 4, "Explica bien, a veces va un poco rápido."],
  [12, "carlos@marketplace.test", "COMPLETADA", 5, "Me dio mucha seguridad para la defensa."],
  [2, "jose@marketplace.test", "ENTREGADA"],
  [6, "valeria@marketplace.test", "PAGO_CONFIRMADO"],
  [11, "sofia@marketplace.test", "ACEPTADA"],
  [13, "ana@marketplace.test", "PENDIENTE"],
  [9, "carlos@marketplace.test", "PENDIENTE"],
  [3, "valeria@marketplace.test", "RECHAZADA"],
  [5, "jose@marketplace.test", "CANCELADA"],
];

// Catálogo académico: universidad → carrera → materias [nombre, código]
const CATALOGO: { nombre: string; siglas: string; dominio: string; carreras: [string, [string, string][]][] }[] = [
  {
    nombre: "Universidad Tecnológica de Honduras",
    siglas: "UTH",
    dominio: "uth.hn",
    carreras: [
      ["Ingeniería en Computación", [["Programación I", "IC-101"], ["Bases de Datos I", "IC-210"], ["Estructuras de Datos", "IC-220"], ["Ingeniería de Software I", "IC-310"]]],
      ["Ingeniería Industrial", [["Cálculo I", "MAT-101"], ["Cálculo II", "MAT-102"], ["Estadística I", "EST-201"], ["Investigación de Operaciones", "II-320"]]],
      ["Ingeniería Civil", [["Dibujo Técnico y AutoCAD", "IC-115"], ["Hidráulica", "ICV-301"], ["Topografía", "ICV-210"]]],
      ["Administración de Empresas", [["Comunicación Oral y Escrita", "COM-101"], ["Contabilidad I", "CON-101"]]],
      ["Diseño Gráfico", [["Diseño Digital", "DG-201"], ["Producción Audiovisual", "DG-305"]]],
      ["Formación general", [["Inglés I", "ING-101"], ["Inglés II", "ING-102"], ["Física I", "FIS-101"]]],
    ],
  },
  {
    nombre: "Universidad Nacional Autónoma de Honduras",
    siglas: "UNAH",
    dominio: "unah.hn",
    carreras: [
      ["Ingeniería en Sistemas", [["Programación I", "MM-314"], ["Matemática I", "MM-110"], ["Física General I", "FS-100"]]],
      ["Medicina", [["Anatomía", "MED-101"], ["Bioquímica", "MED-120"]]],
    ],
  },
  {
    nombre: "Universidad Tecnológica Centroamericana",
    siglas: "UNITEC",
    dominio: "unitec.edu",
    carreras: [["Ingeniería en Sistemas Computacionales", [["Programación Orientada a Objetos", "CCC-205"], ["Redes I", "CCC-310"]]]],
  },
];

// Servicio (índice) → materia de UTH [carrera, materia]
const MATERIA_DE: Record<number, [string, string]> = {
  0: ["Ingeniería en Computación", "Programación I"],
  1: ["Ingeniería en Computación", "Bases de Datos I"],
  2: ["Ingeniería en Computación", "Ingeniería de Software I"],
  3: ["Ingeniería Civil", "Dibujo Técnico y AutoCAD"],
  4: ["Ingeniería Civil", "Hidráulica"],
  5: ["Formación general", "Inglés II"],
  6: ["Formación general", "Inglés I"],
  7: ["Diseño Gráfico", "Diseño Digital"],
  8: ["Diseño Gráfico", "Producción Audiovisual"],
  10: ["Ingeniería Industrial", "Cálculo I"],
  11: ["Ingeniería Industrial", "Estadística I"],
  12: ["Administración de Empresas", "Comunicación Oral y Escrita"],
};

// Cuentas de DEMOSTRACIÓN del panel (solo copia local). La real del dueño: npm run crear-dueno
const EQUIPO_DEMO = [
  { correo: "dueno@studia.test", nombre: "Andros Castro", rol: "DUENO" as const },
  { correo: "admin@studia.test", nombre: "Marcela Toro", rol: "ADMIN" as const },
  { correo: "moderador@studia.test", nombre: "Luis Méndez", rol: "MODERADOR" as const },
];

const dias = (n: number) => new Date(Date.now() - n * 86400000);

async function main() {
  const demoPass = process.env.SEED_DEMO_PASSWORD;
  const equipoPass = process.env.SEED_EQUIPO_PASSWORD;
  if (!demoPass || demoPass.length < 8) throw new Error("Define SEED_DEMO_PASSWORD (mín. 8) en .env antes de sembrar datos.");

  for (const [i, [nombre, slug, icono, descripcion]] of CATEGORIAS.entries()) {
    await prisma.categoria.upsert({ where: { slug }, update: { nombre, icono, descripcion }, create: { nombre, slug, icono, descripcion, orden: (i + 1) * 10 } });
  }
  console.log(`✔ ${CATEGORIAS.length} categorías`);

  for (const u of CATALOGO) {
    const uni = await prisma.universidad.upsert({ where: { siglas: u.siglas }, update: {}, create: { nombre: u.nombre, siglas: u.siglas, dominioCorreo: u.dominio } });
    for (const [carrera, materias] of u.carreras) {
      const c = await prisma.carrera.upsert({ where: { universidadId_nombre: { universidadId: uni.id, nombre: carrera } }, update: {}, create: { universidadId: uni.id, nombre: carrera } });
      for (const [nombre, codigo] of materias) {
        await prisma.materia.upsert({ where: { carreraId_nombre: { carreraId: c.id, nombre } }, update: {}, create: { carreraId: c.id, nombre, codigo } });
      }
    }
  }
  console.log(`✔ catálogo académico: ${CATALOGO.length} universidades`);

  for (const [clave, valor] of [["moderacion_previa", "false"], ["max_publicaciones_dia", "20"], ["whatsapp_soporte", ""]]) {
    await prisma.ajuste.upsert({ where: { clave }, update: {}, create: { clave, valor } });
  }

  // SEED_DEMO="false" crea solo categorías, catálogo académico y ajustes (sin cuentas ni servicios ficticios).
  if (process.env.SEED_DEMO === "false") {
    console.log("ℹ SEED_DEMO=false: no se crean cuentas ni servicios de demostración.");
    return;
  }

  if (equipoPass && equipoPass.length >= 8) {
    const hashEquipo = await bcrypt.hash(equipoPass, 12);
    for (const e of EQUIPO_DEMO) {
      await prisma.equipo.upsert({ where: { correo: e.correo }, update: {}, create: { ...e, contrasenia: hashEquipo, debeCambiarContrasenia: false } });
    }
    console.log(`✔ equipo del panel (demo): ${EQUIPO_DEMO.map((e) => e.correo).join(", ")}`);
  }

  if (await prisma.usuario.findUnique({ where: { correo: ESTUDIANTES[0]!.correo } })) {
    console.log("ℹ Los datos de demostración ya existen; no se duplican.");
    return;
  }

  const hashDemo = await bcrypt.hash(demoPass, 12);
  const ids: Record<string, string> = {};
  for (const [i, e] of ESTUDIANTES.entries()) {
    const u = await prisma.usuario.create({ data: { ...e, contrasenia: hashDemo, fechaRegistro: dias(60 - i * 5) } });
    ids[e.correo] = u.id;
  }
  console.log(`✔ ${ESTUDIANTES.length} estudiantes de demostración`);

  const cats = Object.fromEntries((await prisma.categoria.findMany()).map((c) => [c.slug, c.id]));
  const uth = await prisma.universidad.findUniqueOrThrow({ where: { siglas: "UTH" } });
  await prisma.usuario.updateMany({ where: { id: { in: Object.values(ids) } }, data: { universidadId: uth.id } });
  const materiasUth = await prisma.materia.findMany({ where: { carrera: { universidadId: uth.id } }, include: { carrera: true } });
  const materiaId = (i: number) => {
    const m = MATERIA_DE[i];
    return m ? materiasUth.find((x) => x.carrera.nombre === m[0] && x.nombre === m[1])?.id : undefined;
  };
  const servicios = [];
  for (const [i, [correo, cat, titulo, descripcion, precio, unidadPrecio, modalidad, horario]] of SERVICIOS.entries()) {
    servicios.push(
      await prisma.servicio.create({
        data: { proveedorId: ids[correo]!, categoriaId: cats[cat]!, materiaId: materiaId(i), titulo, descripcion, precio, unidadPrecio, modalidad, horario, fechaPublicacion: dias(40 - i * 2) },
      }),
    );
  }
  console.log(`✔ ${servicios.length} servicios`);

  for (const [i, [idx, cliente, estado, nota, comentario]] of HISTORIAL.entries()) {
    const s = servicios[idx]!;
    const base = 30 - i;
    const pagado = ["PAGO_CONFIRMADO", "ENTREGADA", "COMPLETADA"].includes(estado);
    const sol = await prisma.solicitud.create({
      data: {
        clienteId: ids[cliente]!,
        servicioId: s.id,
        estado,
        modalidad: s.modalidad,
        precioAcordado: s.precio,
        mensajeInicial: "Hola, me interesa tu servicio. ¿Tienes disponibilidad esta semana?",
        fechaSolicitud: dias(base),
        fechaUltimoCambio: dias(Math.max(0, base - 3)),
        ...(pagado ? { metodoPago: "TRANSFERENCIA" as const, fechaPagoConfirmado: dias(base - 1) } : {}),
        ...(estado === "ENTREGADA" || estado === "COMPLETADA" ? { fechaEntrega: dias(base - 2) } : {}),
        ...(estado === "COMPLETADA" ? { fechaFinalizacion: dias(base - 3) } : {}),
      },
    });
    await prisma.mensaje.create({ data: { solicitudId: sol.id, remitenteId: ids[cliente]!, contenido: "¡Hola! Te escribo por la solicitud. ¿Qué día te queda bien?", fechaEnvio: dias(base) } });
    if (estado !== "PENDIENTE") {
      await prisma.mensaje.create({ data: { solicitudId: sol.id, remitenteId: s.proveedorId, contenido: "¡Hola! Claro, coordinemos por aquí los detalles.", fechaEnvio: dias(base - 0.5) } });
    }
    if (nota) await prisma.resena.create({ data: { solicitudId: sol.id, calificacion: nota, comentario, fechaResena: dias(base - 3) } });
  }

  // RF-14: reputación = promedio de calificaciones
  for (const id of Object.values(ids)) {
    const agg = await prisma.resena.aggregate({ where: { solicitud: { servicio: { proveedorId: id } } }, _avg: { calificacion: true }, _count: true });
    await prisma.usuario.update({
      where: { id },
      data: { reputacion: agg._avg.calificacion === null ? null : Math.round(agg._avg.calificacion * 100) / 100, totalResenas: agg._count },
    });
  }
  console.log(`✔ ${HISTORIAL.length} solicitudes con mensajes y reseñas`);

  // Moderación: dos servicios esperando revisión, uno rechazado con motivo y un reporte abierto.
  const fis = materiasUth.find((m) => m.nombre === "Física I")?.id;
  const con = materiasUth.find((m) => m.nombre === "Contabilidad I")?.id;
  await prisma.servicio.createMany({
    data: [
      { proveedorId: ids["carlos@marketplace.test"]!, categoriaId: cats["ciencias"]!, materiaId: fis, titulo: "Tutoría de Física I: cinemática y dinámica", descripcion: "Resolvemos ejercicios de movimiento, leyes de Newton y energía paso a paso, con guías de práctica para el parcial.", precio: 180, unidadPrecio: "HORA", modalidad: "PRESENCIAL", estado: "EN_REVISION", fechaPublicacion: dias(1) },
      { proveedorId: ids["valeria@marketplace.test"]!, categoriaId: cats["matematicas"]!, materiaId: con, titulo: "Excel aplicado a Contabilidad I", descripcion: "Aprende a armar libro diario, mayor y balance de comprobación en Excel con fórmulas y tablas dinámicas.", precio: 160, unidadPrecio: "HORA", modalidad: "VIDEOCONFERENCIA", estado: "EN_REVISION", fechaPublicacion: dias(0.2) },
      { proveedorId: ids["jose@marketplace.test"]!, categoriaId: cats["otros"]!, titulo: "Resúmenes de los parciales anteriores de Cálculo", descripcion: "Comparto los parciales resueltos de semestres pasados para que estudies.", precio: 100, unidadPrecio: "SERVICIO", estado: "RECHAZADO", motivoRechazo: "Comparte exámenes de otros estudiantes. Ofrece en su lugar una guía de práctica propia.", fechaPublicacion: dias(4), fechaRevision: dias(3) },
    ],
  });
  await prisma.reporte.create({
    data: { servicioId: servicios[2]!.id, reportanteId: ids["valeria@marketplace.test"]!, tipo: "EXAMEN_O_TAREA", motivo: "Parece que ofrece hacer el proyecto completo para entregarlo, no solo revisarlo.", fecha: dias(0.5) },
  });
  console.log("✔ moderación: 2 en revisión, 1 rechazado, 1 reporte abierto");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
