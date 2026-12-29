// Languages: English (the original) and Croatian (hrvatski).
// t("English text") returns the Croatian version when the visitor picked Croatian.
// Placeholders like {n} or {name} are filled from the second argument.

const KEY = "shelves.lang";
export const LANGS = { en: "English", hr: "Hrvatski" };

function detect() {
  try { const s = localStorage.getItem(KEY); if (s && LANGS[s]) return s; } catch { /* private mode */ }
  const nav = (navigator.languages || [navigator.language || "en"]).join(",").toLowerCase();
  return /(^|,)(hr|bs|sr|sh)\b/.test(nav) ? "hr" : "en";
}
export let lang = detect();
document.documentElement.lang = lang;

export function setLang(l) {
  if (!LANGS[l]) return;
  lang = l;
  document.documentElement.lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* private mode */ }
}
export const isHr = () => lang === "hr";

const fill = (s, v) => (v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s);
export function t(en, vars) {
  const s = lang === "hr" && HR[en] !== undefined ? HR[en] : en;
  return fill(s, vars);
}

// Croatian plural: forms = [1 knjiga, 2 knjige, 5 knjiga]
export function plural(n, forms) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return forms[0];
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return forms[1];
  return forms[2];
}

// Shelf-section and common lookup genres. Stored data stays in English; only the label changes.
const GENRES_HR = {
  "Comics": "Stripovi", "Poetry": "Poezija", "Fantasy": "Fantastika", "Sci-Fi": "Znanstvena fantastika", "Horror": "Horor",
  "Mystery": "Misterij", "Romance": "Ljubavni", "Young Adult": "Za mlade", "Historical": "Povijesni", "Classics": "Klasici",
  "Non-fiction": "Publicistika", "Literary": "Književna proza", "Adventure": "Avantura", "Animation": "Animirani",
  "Documentary": "Dokumentarni", "Comedy": "Komedija", "Crime": "Krimić", "Action": "Akcija", "Musical": "Mjuzikl",
  "Family": "Obiteljski", "Drama": "Drama", "Hip-Hop": "Hip-hop", "R&B": "R&B", "Pop": "Pop", "Rock": "Rock",
  "Indie": "Indie", "Electronic": "Elektronika", "Jazz": "Jazz", "Classical": "Klasična", "Soundtrack": "Filmska glazba",
  "Country": "Country", "Fics": "Fikovi", "Unsorted": "Nesvrstano", "Other": "Ostalo",
  "Fiction": "Fikcija", "Romantasy": "Romantasy", "Thriller": "Triler", "Science Fiction": "Znanstvena fantastika",
  "Magic": "Magija", "Dragons": "Zmajevi", "Juvenile Fiction": "Dječja proza", "Literature": "Književnost",
  "Family Life": "Obiteljski život", "Friendship": "Prijateljstvo", "Fairy Tales": "Bajke", "Mythology": "Mitologija",
  "War": "Rat", "History": "Povijest", "Biography": "Biografija", "Music": "Glazba", "Sports": "Sport", "Medical": "Medicinski",
  "Supernatural": "Nadnaravno", "Kids": "Za djecu", "Children": "Za djecu", "Enemies to Lovers": "Od neprijatelja do ljubavnika",
  "Slow Burn": "Polagano tinjanje", "Gothic": "Gotika", "Short Stories": "Kratke priče", "Design": "Dizajn", "Illustration": "Ilustracija", "Typography": "Tipografija", "Drawing": "Crtanje", "Creativity": "Kreativnost", "School": "Škola", "Magic School": "Škola magije", "Witches": "Vještice", "Wizards": "Čarobnjaci", "Comedy-drama": "Dramedija", "Found Family": "Odabrana obitelj",
};
export const tg = g => (lang === "hr" && GENRES_HR[g]) || g;

const HR = {
  // top bar & hall
  "Back to the Hall": "Natrag u dvoranu",
  "The Hall": "Dvorana",
  "Invite a friend": "Pozovi prijatelja",
  "My shelf": "Moja polica",
  "Signed in as {name}": "Prijavljen/a kao {name}",
  "Account": "Račun",
  "Make my bookcase": "Napravi moju policu",
  "Sign in": "Prijava",
  "Your name on the shelf": "Tvoje ime na polici",
  "Your name": "Tvoje ime",
  "Change the room": "Promijeni sobu",
  "Language": "Jezik",
  "Switch to English": "Switch to English",
  "Prebaci na hrvatski": "Prebaci na hrvatski",
  "waiting for stories…": "čeka priče…",
  "You": "Ti",
  "a fresh new bookcase": "nova, prazna polica",
  "An empty alcove": "Prazna niša",
  "Send your link to a friend and their bookcase will appear right here.": "Pošalji poveznicu prijatelju i njegova će se polica pojaviti upravo ovdje.",
  "This alcove is free": "Ova niša je slobodna",
  "Claim it and fill a bookcase with your own stories.": "Zauzmi je i napuni policu svojim pričama.",
  "Room for friends": "Mjesta za prijatelje",
  "Once the Hall is opened to friends (see the README), their bookcases appear here.": "Kad se dvorana otvori prijateljima (vidi README), njihove police pojavit će se ovdje.",
  "Your shelf is saved in this browser for now. To share it and give friends their own bookcases in this Hall, follow the short steps in the README.": "Tvoja polica zasad je spremljena samo u ovom pregledniku. Da je podijeliš i prijateljima daš vlastite police u ovoj dvorani, prati kratke korake u README-u.",
  "The Hall’s doors are stuck. Check your connection and refresh.": "Vrata dvorane su zapela. Provjeri vezu i osvježi stranicu.",
  "Someone": "Netko",

  // library
  "Vacant": "Prazno",
  "Nobody here yet": "Ovdje još nema nikoga",
  "This bookcase hasn’t been built.": "Ova polica još nije napravljena.",
  "Your Shelf": "Tvoja polica",
  "Every story you finish earns its place here.": "Svaka priča koju završiš zaslužuje mjesto ovdje.",
  "You are visiting. Leave a rating on anything you have read or watched too.": "U posjetu si. Ocijeni sve što si i ti pročitao/la ili pogledao/la.",
  "Shelves": "Police",
  "Find on this shelf": "Traži na ovoj polici",
  "Pull from the shelf: dragons, magic school, funny…": "Izvuci s police: zmajevi, škola magije, smiješno…",
  "Arrange by": "Složi po",
  "By genre": "Po žanru", "As placed": "Kako je dodano", "By title": "Po naslovu", "By author": "Po autoru",
  "By creator": "Po autoru", "By rating": "Po ocjeni", "By year": "Po godini", "By colour (rainbow!)": "Po boji (duga!)",
  "Find me something": "Nađi mi nešto",
  "Add a wish": "Dodaj želju",
  "Nothing here yet.": "Ovdje još nema ničega.",
  "No wishes yet.": "Još nema želja.",
  "Friends rated or commented on this": "Prijatelji su ovo ocijenili ili komentirali",
  "Nothing on this shelf whispers “{q}” yet. Try another word, or": "Ništa na ovoj polici još ne šapće „{q}”. Probaj drugu riječ ili",
  "find something new about it": "nađi nešto novo o tome",
  "Close": "Zatvori",

  // detail
  "{n} pages": "{n} str.",
  "your shelf": "tvoja polica",
  "Read the whole blurb": "Pročitaj cijeli opis",
  "No description was found": "Opis nije pronađen",
  ". You can write one with Edit.": ". Možeš ga napisati preko Uredi.",
  "Open the story ↗": "Otvori priču ↗",
  "Your rating": "Tvoja ocjena",
  "Read it too? Your rating": "I ti si je pročitao/la? Tvoja ocjena",
  "Seen it too? Your rating": "I ti si to gledao/la? Tvoja ocjena",
  "A little note: favourite moment, who you’d lend it to…": "Mala bilješka: najdraži trenutak, kome bi je posudio/la…",
  "Make your own bookcase": "Napravi svoju policu",
  " to leave a rating.": " da bi ostavio/la ocjenu.",
  " to join the conversation.": " da se uključiš u razgovor.",
  "What everyone thought": "Što su svi mislili",
  "average": "prosjek",
  "Comments": "Komentari",
  "Comments are almost ready: the Hall’s keeper still has to open them in the database.": "Komentari su skoro spremni: čuvar dvorane ih još mora uključiti u bazi.",
  "Say something about it. Everyone in the Hall can read this.": "Reci nešto o tome. Svi u dvorani mogu ovo pročitati.",
  "Post": "Objavi",
  "Delete this comment": "Obriši ovaj komentar",
  "Delete": "Obriši",
  "Delete?": "Obrisati?",
  "No comments yet. Start the conversation.": "Još nema komentara. Započni razgovor.",
  "Couldn’t delete that. Try again?": "Nije uspjelo brisanje. Pokušaj opet?",
  "Comment posted ✦": "Komentar objavljen ✦",
  "The ink smudged: ": "Tinta se razmazala: ",
  "try again": "pokušaj opet",
  "Edit": "Uredi",
  "Share card": "Kartica za dijeljenje",
  "Copy link": "Kopiraj poveznicu",
  "Remove": "Ukloni",
  "Really remove?": "Stvarno ukloniti?",
  "Rating cleared": "Ocjena obrisana",
  "{stars} saved": "{stars} spremljeno",
  "Pick some stars first, then your note is saved with them": "Prvo odaberi zvjezdice, pa se bilješka sprema s njima",
  "Note tucked in ✦": "Bilješka spremljena ✦",
  "Painting the card…": "Slikam karticu…",
  "Card saved to your downloads ✦": "Kartica je spremljena u preuzimanja ✦",
  "The card smudged. Try again?": "Kartica se razmazala. Pokušaj opet?",
  "Link copied. Send it to a friend ✦": "Poveznica kopirana. Pošalji je prijatelju ✦",
  "Copy this link:": "Kopiraj ovu poveznicu:",
  "“{title}” was returned to the wild": "„{title}” je vraćena u divljinu",
  "Where to read it": "Gdje je čitati",
  "Free & legal: borrow e-books from Open Library, classics from Project Gutenberg, or preview on Google Books.": "Besplatno i legalno: posudi e-knjigu na Open Libraryju, klasike na Projektu Gutenberg ili pregledaj na Google Booksu.",
  "Borrow on Open Library": "Posudi na Open Libraryju",
  "Project Gutenberg (classics)": "Projekt Gutenberg (klasici)",
  "Google Books preview": "Pregled na Google Booksu",

  // free shelf
  "Free to read": "Besplatne knjige",
  "Recommended": "Preporuke",
  "Good books that cost nothing, all of them legal. Pick one and start reading.": "Dobre knjige koje ne koštaju ništa, i to posve legalno. Odaberi jednu i počni čitati.",
  "New on the shelf": "Novo na polici",
  "Always free online": "Uvijek besplatno online",
  "Free ebooks": "Besplatne e-knjige",
  "Store offers can end any day, so check that the price says 0.00 before you click Buy.": "Ponude u trgovinama mogu završiti bilo koji dan, zato prije kupnje provjeri piše li cijena 0,00.",
  "See today’s free Kindle fantasy ↗": "Današnja besplatna fantastika za Kindle ↗",
  "Free to read online, no account needed.": "Čita se besplatno online, bez registracije.",
  "The author gives this ebook away for free.": "Autorica ovu e-knjigu dijeli besplatno.",
  "Free when last checked, on {day}.": "Besplatna pri zadnjoj provjeri, {day}",
  "Check that the price says 0.00 before you click Buy.": "Prije kupnje provjeri piše li cijena 0,00.",
  "in Croatian": "na hrvatskom", "in English": "na engleskom",
  "Get it on {where}": "Preuzmi: {where}",
  "Read on {where}": "Čitaj: {where}",

  // add
  "The Scribe’s Desk": "Pisarev stol",
  "Write a title and I’ll find its author, story and cover. If there’s no cover, I’ll bind a handmade one.": "Upiši naslov i pronaći ću autora, radnju i naslovnicu. Ako naslovnice nema, uvezat ću ručno izrađenu.",
  "What kind": "Vrsta",
  "Which shelf": "Koja polica",
  "Find": "Traži",
  "Can’t find it, or it’s a fic?": "Ne možeš je naći ili je to fik?",
  "Write it in by hand": "Upiši ručno",
  "(AO3, Wattpad, Tumblr and anything else).": "(AO3, Wattpad, Tumblr i sve ostalo).",
  "Searching the archives…": "Pretražujem arhive…",
  "Nothing turned up for “{q}”.": "Za „{q}” ništa nije pronađeno.",
  "Bind a handmade copy instead": "Uveži ručni primjerak",
  "Mend the binding": "Popravi uvez",
  "Bind a handmade copy": "Uveži ručni primjerak",
  "Ready for the shelf?": "Spremno za policu?",
  "Change anything you like.": "Promijeni što god želiš.",
  "Check the details, fix anything, then place it on your shelf.": "Provjeri podatke, ispravi što treba i stavi je na policu.",
  "Title": "Naslov",
  "Author": "Autor",
  "Director": "Redatelj",
  "Network / creator": "Mreža / autor",
  "Artist": "Izvođač",
  "Year": "Godina",
  "Where it lives": "Gdje se nalazi",
  "Link (optional)": "Poveznica (nije obavezno)",
  "Genres & themes": "Žanrovi i teme",
  "Add a genre or theme and press Enter (e.g. enemies to lovers)": "Dodaj žanr ili temu i pritisni Enter (npr. enemies to lovers)",
  "What it’s about": "O čemu se radi",
  "A few lines about the story…": "Nekoliko rečenica o priči…",
  "Cover image link (optional)": "Poveznica na naslovnicu (nije obavezno)",
  "Leave empty for a handmade cover": "Ostavi prazno za ručno izrađenu naslovnicu",
  "Shelf": "Polica",
  "{n} stars": "{n} zvjezdica",
  "Save": "Spremi",
  "Place it on the shelf": "Stavi na policu",
  "Add it again anyway": "Ipak dodaj još jednom",
  "Already on your shelf": "Već je na tvojoj polici",
  "“{title}” is under {shelf}.": "„{title}” je pod: {shelf}.",
  "Open it": "Otvori",
  "On your shelf": "Već imaš",
  "None yet": "Još ništa",
  "It will stand in the <b>{g}</b> section. ": "Stajat će u odjeljku <b>{g}</b>. ",
  "No genre yet: pick one so it gets a section. ": "Još nema žanra: odaberi jedan da dobije svoj odjeljak. ",
  "Quick picks:": "Brzi odabir:",
  "Untitled": "Bez naslova",
  "Mended ✦": "Popravljeno ✦",
  "“{title}” is on your shelf ✦": "„{title}” je na tvojoj polici ✦",

  // suggest
  "Find me something…": "Nađi mi nešto…",
  "Tell me what you’re in the mood for: a few words like <i>dragons, enemies to lovers, cosy village</i>.": "Reci mi za što si raspoložen/a: nekoliko riječi poput <i>zmajevi, enemies to lovers, ugodno selo</i>.",
  "dragons, found family, slow burn…": "zmajevi, found family, slow burn…",
  "Conjure": "Začaraj",
  "Stories & fics": "Priče i fikovi",
  "Sorted by most kudos": "Poredano po najviše kudosa",
  "Stories & serials": "Priče i serijali",
  "Fics, recs & moodboards": "Fikovi, preporuke i moodboardi",
  "Reviews & lists": "Recenzije i liste",
  "{hint} for “{q}”": "{hint} za „{q}”",
  "Found a fic you love?": "Našao/la si fik koji voliš?",
  "Put it on your shelf": "Stavi ga na policu",
  " with a handmade cover.": " s ručno izrađenom naslovnicom.",
  "Already on friends’ shelves": "Već na policama prijatelja",
  "You already have": "Već imaš",
  "Books that might enchant you": "Knjige koje bi te mogle začarati",
  "Asking the librarians…": "Pitam knjižničare…",
  "Want to read": "Želim pročitati",
  "The librarians found nothing for that. Try fewer or simpler words (e.g. “dragons” or “witch romance”).": "Knjižničari nisu ništa našli. Probaj s manje ili jednostavnijih riječi (npr. „zmajevi” ili „witch romance”).",

  // invite / auth / account
  "Anyone with this link can make a bookcase with their own name in {hall}. They’ll see every shelf here, and you can rate each other’s books and films.": "Svatko s ovom poveznicom može napraviti policu sa svojim imenom u dvorani {hall}. Vidjet će sve police ovdje, a međusobno možete ocjenjivati knjige i filmove.",
  "Copy": "Kopiraj",
  "Send it…": "Pošalji…",
  "Only people you send the link to will know the Hall exists.": "Za dvoranu će znati samo oni kojima pošalješ poveznicu.",
  "Invitation copied ✦": "Pozivnica kopirana ✦",
  "Come build your bookcase next to mine in {hall}!": "Dođi napraviti svoju policu pored moje u dvorani {hall}!",
  "Your name (written on your shelf)": "Tvoje ime (piše na tvojoj polici)",
  "e.g. Mirko": "npr. Mirko",
  "A short username (for your shelf’s link)": "Kratko korisničko ime (za poveznicu tvoje police)",
  "e.g. mirko": "npr. mirko",
  "Email": "E-mail",
  "Password": "Lozinka",
  "Claim your alcove": "Zauzmi svoju nišu",
  "Welcome back": "Dobro došao/la natrag",
  "Your bookcase will stand in {hall} next to your friends’.": "Tvoja polica stajat će u dvorani {hall} pored polica tvojih prijatelja.",
  "Your candle’s still lit.": "Tvoja svijeća još gori.",
  "Build my bookcase": "Napravi moju policu",
  "That username is taken. Try another.": "To korisničko ime je zauzeto. Probaj drugo.",
  "Almost there! Check your email for a confirmation link, then come back and sign in.": "Skoro gotovo! Provjeri e-mail i klikni poveznicu za potvrdu, pa se vrati i prijavi.",
  "Welcome, {name} ✦": "Dobro došao/la, {name} ✦",
  "Something went wrong.": "Nešto je pošlo po zlu.",
  "Name on your shelf": "Ime na tvojoj polici",
  "Sign out": "Odjava",
  "Bring shelf from this browser": "Prenesi policu iz ovog preglednika",
  "Nameplate polished ✦": "Pločica s imenom ulaštena ✦",
  "Carrying books…": "Prenosim knjige…",
  "Brought over {n} stories ✦": "Preneseno priča: {n} ✦",
  "Pick a look for the Hall and every shelf in it. Only this browser changes.": "Odaberi izgled dvorane i svih polica u njoj. Mijenja se samo u ovom pregledniku.",
  "Welcome to the {name} ✦": "Dobro došao/la u: {name} ✦",
  "Who keeps this shelf?": "Čija je ovo polica?",
  "Your name goes on the brass plate of your bookcase.": "Tvoje ime ide na mjedenu pločicu tvoje police.",
  "Engrave it": "Ugraviraj",
  "Nameplate engraved ✦": "Pločica s imenom ugravirana ✦",
  "just now": "upravo sada",

  // calculate
  "Calculate my shelf": "Izračunaj moju policu",
  "Calculate this shelf": "Izračunaj ovu policu",
  "Time spent": "Potrošeno vrijeme",
  "What the shelf cost": "Koliko je polica koštala",
  "Time well spent": "Dobro potrošeno vrijeme",
  "estimate": "procjena",
  "yours": "tvoje",
  "Croatian price": "HR cijena",
  "online": "online",

  // sources
  "A book": "Knjiga",
  "AO3 fic": "AO3 fik",
  "Wattpad story": "Wattpad priča",
  "Tumblr fic": "Tumblr fik",
  "Other story": "Druga priča",
};
