// Strings of the Learn tab (src/components/dash/learn). Read with useTexts().
const en = {
  views: "Places in Learn", courses: "Courses", certificates: "Certificates", rooms: "Study rooms",
  continue: "Pick up where you left off", stoppedAt: "You stopped at {x}", doneOf: "{a} of {b} lessons done",
  startTitle: "Learn from the people who built it", startText: "Full courses from Y Combinator, Harvard, MIT, Stanford and Google. Watch them here, and every lesson you finish counts.", startWith: "Start with {x}",
  progress: "Your progress", statLessons: "lesson done|lessons done", statXp: "XP earned|XP earned", statCertificates: "certificate|certificates", statPerDay: "Lessons finished per day",
  search: "Course, topic or lesson", topic: "Topic", all: "All",
  "topic.Entrepreneurship": "Entrepreneurship", "topic.Business": "Business", "topic.Marketing": "Marketing", "topic.Finance": "Finance", "topic.Science": "Science", "topic.Technology": "Technology",
  nLessons: "{n} lesson|{n} lessons", nHours: "{x} hour|{x} hours", playlist: "Playlist", finished: "Finished",
  noMatch: "No course matches", noMatchText: "Try another word or topic.", clear: "Clear filters",
  allCourses: "All courses", play: "Play {x}", lessonNow: "Lesson {a}: {b}", lessons: "Lessons", done: "Done",
  howItCounts: "A lesson counts by itself when you watch it to the end: +{n} XP. Finish them all and you get a certificate.",
  finishPlaylist: "I finished it (+{n} XP)", seeCertificate: "See certificate", getCertificate: "Get your certificate",
  gained: "+{n} XP for {x}", certified: "You earned the certificate for {x}", failed: "That did not work. Try again.", noVideo: "The video did not load. Check your connection.",
  noCertificates: "Your first certificate starts with a lesson", noCertificatesText: "Finish every lesson of a course and Startup Factory Hub issues your certificate, with a public page to prove it.", seeCourses: "See the courses",
  errorTitle: "This did not load", errorText: "Check your connection and try again.", retry: "Try again",
  noRooms: "Open the first study room", noRoomsText: "Study with other students: talk, share files and keep each other going.", createRoom: "Create a room", createRoomText: "Any student can find it and join.",
  roomName: "Name", roomAbout: "What will you study? (optional)", roomImage: "Image (optional)", nMembers: "{n} member|{n} members", openRoom: "Open", join: "Join",
  allRooms: "All rooms", deleteRoom: "Delete room", sure: "Delete?", leave: "Leave", talk: "Conversation", talkNone: "Nobody has written yet. Say what you are working on.", write: "Write to the room", send: "Send",
  files: "Files", addFile: "Add a file", filesNone: "Notes and exercises you share appear here.", members: "Members", someone: "A member",
};

export type LearnKey = keyof typeof en;

const es: Record<LearnKey, string> = {
  views: "Lugares de Aprender", courses: "Cursos", certificates: "Certificados", rooms: "Salas de estudio",
  continue: "Sigue donde lo dejaste", stoppedAt: "Te quedaste en {x}", doneOf: "{a} de {b} lecciones hechas",
  startTitle: "Aprende de quienes ya lo construyeron", startText: "Cursos completos de Y Combinator, Harvard, MIT, Stanford y Google. Míralos aquí: cada lección que terminas cuenta.", startWith: "Empezar con {x}",
  progress: "Tu progreso", statLessons: "lección hecha|lecciones hechas", statXp: "XP ganado|XP ganados", statCertificates: "certificado|certificados", statPerDay: "Lecciones terminadas por día",
  search: "Curso, tema o lección", topic: "Tema", all: "Todo",
  "topic.Entrepreneurship": "Emprendimiento", "topic.Business": "Negocios", "topic.Marketing": "Marketing", "topic.Finance": "Finanzas", "topic.Science": "Ciencia", "topic.Technology": "Tecnología",
  nLessons: "{n} lección|{n} lecciones", nHours: "{x} hora|{x} horas", playlist: "Lista de videos", finished: "Terminado",
  noMatch: "Ningún curso coincide", noMatchText: "Prueba con otra palabra o tema.", clear: "Quitar filtros",
  allCourses: "Todos los cursos", play: "Reproducir {x}", lessonNow: "Lección {a}: {b}", lessons: "Lecciones", done: "Hecha",
  howItCounts: "Una lección cuenta sola cuando la ves hasta el final: +{n} XP. Termínalas todas y recibes un certificado.",
  finishPlaylist: "Lo terminé (+{n} XP)", seeCertificate: "Ver certificado", getCertificate: "Obtener tu certificado",
  gained: "+{n} XP por {x}", certified: "Ganaste el certificado de {x}", failed: "No funcionó. Intenta de nuevo.", noVideo: "El video no se cargó. Revisa tu conexión.",
  noCertificates: "Tu primer certificado empieza con una lección", noCertificatesText: "Termina todas las lecciones de un curso y Startup Factory Hub emite tu certificado, con una página pública que lo demuestra.", seeCourses: "Ver los cursos",
  errorTitle: "Esto no se cargó", errorText: "Revisa tu conexión e intenta de nuevo.", retry: "Intentar de nuevo",
  noRooms: "Abre la primera sala de estudio", noRoomsText: "Estudia con otros estudiantes: conversen, compartan archivos y anímense a seguir.", createRoom: "Crear una sala", createRoomText: "Cualquier estudiante puede encontrarla y unirse.",
  roomName: "Nombre", roomAbout: "¿Qué van a estudiar? (opcional)", roomImage: "Imagen (opcional)", nMembers: "{n} miembro|{n} miembros", openRoom: "Abrir", join: "Unirme",
  allRooms: "Todas las salas", deleteRoom: "Eliminar sala", sure: "¿Eliminar?", leave: "Salir", talk: "Conversación", talkNone: "Nadie ha escrito aún. Cuenta en qué estás trabajando.", write: "Escribe a la sala", send: "Enviar",
  files: "Archivos", addFile: "Añadir archivo", filesNone: "Aquí aparecen los apuntes y ejercicios que compartan.", members: "Miembros", someone: "Un miembro",
};

export const learnTexts = { en, es };
