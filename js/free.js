// The free shelf: hand-picked books anyone can read legally for nothing.
//
//   status "done" → always free online (public domain, or shared by the author/publisher)
//   status "want" → free ebooks in the stores (Kindle and others)
//
// Store offers end without warning. Each one carries `seen`, the day it was last confirmed free,
// and drops off the shelf OFFER_DAYS later. `standing: true` marks books the author gives away for good.
// To refresh the shelf: check an offer again and change its `seen` date.

const OFFER_DAYS = 7;
export const FREE_OWNER = { id: "free-shelf", username: "", display_name: "" };
export const MORE_FREE_KINDLE = "https://www.freebooksy.com/read/genre/fantasy/";

const se = path => ({ link: `https://standardebooks.org/ebooks/${path}`, where: "Standard Ebooks" });

// Covers by Open Library id. Books without one get a handmade cover.
const ol = id => `https://covers.openlibrary.org/b/id/${id}-L.jpg`;

const BOOKS = [
  /* ── always free online ── */
  { title: "Pride and Prejudice", creator: "Jane Austen", year: "1813", pages: 400, genres: ["Romance", "Classics", "Enemies to Lovers"], ...se("jane-austen/pride-and-prejudice"),
    en: "Elizabeth Bennet is sure that proud Mr. Darcy is the last man she could ever marry. The original enemies-to-lovers slow burn.",
    hr: "Elizabeth Bennet sigurna je da je oholi gospodin Darcy posljednji čovjek za kojeg bi se udala. Izvorni „enemies to lovers” s polaganim tinjanjem." },
  { title: "Jane Eyre", cover: ol(8235363), creator: "Charlotte Brontë", year: "1847", pages: 620, genres: ["Romance", "Gothic", "Classics"], ...se("charlotte-bronte/jane-eyre"),
    en: "A quiet governess falls for the brooding master of Thornfield Hall, a house with a secret behind a locked door.",
    hr: "Tiha guvernanta zaljubljuje se u mračnog gospodara Thornfielda, kuće koja iza zaključanih vrata skriva tajnu." },
  { title: "Wuthering Heights", cover: ol(12818862), creator: "Emily Brontë", year: "1847", pages: 390, genres: ["Romance", "Gothic", "Classics"], ...se("emily-bronte/wuthering-heights"),
    en: "Cathy and Heathcliff love each other so fiercely that it ruins everyone around them, out on the wild Yorkshire moors.",
    hr: "Cathy i Heathcliff vole se tako silovito da unište sve oko sebe, usred divljih pustopoljina Yorkshirea." },
  { title: "The Blue Castle", cover: ol(14640067), creator: "L. M. Montgomery", year: "1926", pages: 230, genres: ["Romance", "Classics"], ...se("l-m-montgomery/the-blue-castle"),
    en: "Told she has a year to live, timid Valancy stops obeying her awful family and goes looking for love in a cabin in the woods. Very cosy.",
    hr: "Kad joj kažu da ima još godinu dana života, plaha Valancy prestaje slušati svoju groznu obitelj i kreće po ljubav u kolibu u šumi. Jako ugodno za čitanje." },
  { title: "Little Women", cover: ol(8775559), creator: "Louisa May Alcott", year: "1868", pages: 620, genres: ["Classics", "Family Life"], ...se("louisa-may-alcott/little-women"),
    en: "Four very different sisters grow up, quarrel, fall in love and put on plays while their father is away at war.",
    hr: "Četiri posve različite sestre odrastaju, svađaju se, zaljubljuju i izvode predstave dok im je otac u ratu." },
  { title: "Anne of Green Gables", cover: ol(14641084), creator: "L. M. Montgomery", year: "1908", pages: 340, genres: ["Young Adult", "Classics", "Friendship"], ...se("l-m-montgomery/anne-of-green-gables"),
    en: "A red-haired orphan with far too much imagination lands on a farm that had asked for a boy, and wins everyone over.",
    hr: "Crvenokosa sirotica s previše mašte stiže na imanje koje je tražilo dječaka i osvaja sve redom." },
  { title: "The Secret Garden", cover: ol(12622062), creator: "Frances Hodgson Burnett", year: "1911", pages: 270, genres: ["Young Adult", "Classics", "Friendship"], ...se("frances-hodgson-burnett/the-secret-garden"),
    en: "A lonely girl in a big house on the moor finds the key to a garden nobody has entered for ten years. Pure cottagecore.",
    hr: "Usamljena djevojčica u velikoj kući pronalazi ključ vrta u koji deset godina nitko nije ušao. Čisti cottagecore." },
  { title: "The Princess and the Goblin", cover: ol(14363454), creator: "George MacDonald", year: "1872", pages: 170, genres: ["Fantasy", "Fairy Tales", "Magic"], ...se("george-macdonald/the-princess-and-the-goblin"),
    en: "Princess Irene, a miner boy and a magic thread against the goblins tunnelling under her castle. An early classic of fantasy.",
    hr: "Princeza Irene, mladi rudar i čarobna nit protiv goblina koji kopaju tunele ispod njezina dvorca. Jedan od prvih klasika fantastike." },
  { title: "Dracula", creator: "Bram Stoker", year: "1897", pages: 540, genres: ["Horror", "Gothic", "Classics"], ...se("bram-stoker/dracula"),
    en: "Letters and diaries follow the Count from his castle in Transylvania to London, and the friends who hunt him down.",
    hr: "Pisma i dnevnici prate grofa od dvorca u Transilvaniji do Londona te prijatelje koji ga love." },
  { title: "Carmilla", creator: "Joseph Sheridan Le Fanu", year: "1872", pages: 110, genres: ["Horror", "Gothic", "Classics"],
    link: "https://www.gutenberg.org/cache/epub/10007/pg10007-images.html", where: "Project Gutenberg",
    en: "A mysterious, beautiful guest arrives at a lonely castle, and Laura starts having strange dreams. A vampire story older than Dracula, short enough for one evening.",
    hr: "U osamljeni dvorac stiže tajanstvena lijepa gošća, a Laura počinje čudno sanjati. Priča o vampirici starija od Drakule, taman za jednu večer." },
  { title: "Little Brother", cover: ol(5728633), creator: "Cory Doctorow", year: "2008", pages: 380, genres: ["Sci-Fi", "Young Adult", "Thriller"],
    link: "https://craphound.com/littlebrother/download/", where: "craphound.com",
    en: "After an attack on San Francisco, teenage hackers take on a government that watches everyone. The author gives the ebook away himself.",
    hr: "Nakon napada na San Francisco tinejdžeri hakeri suprotstavljaju se državi koja sve nadzire. E-knjigu besplatno dijeli sam autor." },
  { title: "Priče iz davnine", creator: "Ivana Brlić-Mažuranić", year: "1916", pages: 135, genres: ["Fantasy", "Fairy Tales", "Mythology"], lang: "hr",
    link: "https://lektire.skole.hr/wp-content/uploads/2020/01/brlic-mazuranic_price-iz-davninee.pdf", where: "CARNET eLektire",
    en: "Potjeh, Regoč, Stribor’s Forest: Croatia’s best-loved fairy tales, woven from Slavic myth. In Croatian.",
    hr: "Potjeh, Regoč, Šuma Striborova: najdraže hrvatske bajke, istkane od slavenskih mitova. Na hrvatskom." },
  { title: "Croatian Tales of Long Ago", cover: ol(6114789), creator: "Ivana Brlić-Mažuranić", year: "1922", pages: 260, genres: ["Fantasy", "Fairy Tales", "Mythology"],
    link: "https://www.gutenberg.org/cache/epub/60095/pg60095-images.html", where: "Project Gutenberg",
    en: "The English translation of Priče iz davnine. Lovely to send to a friend who doesn’t read Croatian.",
    hr: "Engleski prijevod Priča iz davnine. Lijepo za poslati prijateljima koji ne čitaju hrvatski." },
  { title: "Ah, ludnica", creator: "Sanja Pilić", year: "", pages: 0, genres: ["Literary", "Short Stories"], lang: "hr",
    link: "https://elektronickeknjige.com/biblioteke/online/ah-ludnica/", where: "Besplatne elektroničke knjige",
    en: "About thirty short, witty pieces about the outsiders and eccentrics of Zagreb. In Croatian.",
    hr: "Tridesetak kratkih priča o zagrebačkim čudacima i autsajderima. Na hrvatskom." },

  /* ── free ebooks in the stores ── */
  { store: true, standing: true, seen: "2026-12-28", title: "The Last Pendragon", cover: ol(12644798), creator: "Sarah Woodbury", year: "2010", pages: 149, genres: ["Fantasy", "Romance", "Historical"], series: "The Last Pendragon Saga #1",
    link: "https://www.amazon.com/dp/B01BS64CJY", where: "Amazon Kindle",
    en: "Princess Rhiann was raised to fear demons. Then she meets Cade, King Arthur’s heir, who has a dangerous tie to the sidhe.",
    hr: "Princezu Rhiann odgojili su da se boji demona. A onda upozna Cadea, nasljednika kralja Arthura, kojeg s vilinskim svijetom veže opasna tajna." },
  { store: true, standing: true, seen: "2026-12-29", title: "The Emperor's Edge", creator: "Lindsay Buroker", year: "2010", pages: 425, genres: ["Fantasy", "Adventure"], series: "The Emperor's Edge #1",
    link: "https://books2read.com/emperorsedge1", where: "Books2Read",
    en: "Law enforcer Amaranthe is sent after the empire’s deadliest assassin and starts to suspect that someone wants her dead too.",
    hr: "Čuvaricu reda Amaranthe šalju na najopasnijeg ubojicu u carstvu, a ona počne sumnjati da netko i njoj radi o glavi." },
  { store: true, seen: "2026-12-29", title: "A Court of Greed and Excess", creator: "Zara Dusk", year: "", pages: 296, genres: ["Romantasy", "Fantasy", "Enemies to Lovers"], series: "Royal Fae of Arathay #1",
    link: "https://www.amazon.com/dp/B0C1K4W1LD", where: "Amazon Kindle",
    en: "A human thief is mistaken for a lost fae princess and lands in the middle of court politics, facing a rival fae prince.",
    hr: "Ljudsku kradljivicu zamijene za izgubljenu vilinsku princezu, pa završi usred dvorskih spletki i sukoba s vilinskim princem." },
  { store: true, seen: "2026-12-29", title: "Legacy Academy: Year One", creator: "M Guida", year: "", pages: 0, genres: ["Fantasy", "Dragons", "Magic School"], series: "Legacy Academy #1",
    link: "https://www.amazon.com/dp/B087ZRJKG6", where: "Amazon Kindle",
    en: "A supernatural academy with dragon shifters, vampires and royal intrigue. One for the gap Fourth Wing left behind.",
    hr: "Nadnaravna akademija sa zmajevima, vampirima i kraljevskim spletkama. Za sve kojima nedostaje Fourth Wing." },
  { store: true, seen: "2026-12-26", title: "The Palace of Lost Memories", cover: ol(9619034), creator: "C.J. Archer", year: "2018", pages: 0, genres: ["Fantasy", "Romance", "Mystery"], series: "After the Rift #1",
    link: "https://www.amazon.com/dp/B07FKBHRJP", where: "Amazon Kindle",
    en: "Someone poisoned the woman who may become queen. Josie, a doctor’s assistant, enters a palace where everyone hides something, the captain of the guards included.",
    hr: "Netko je otrovao moguću buduću kraljicu. Liječnička pomoćnica Josie ulazi u palaču u kojoj svatko nešto skriva, pa i kapetan straže." },
];

const DAY = 86400000;
export function freeItems(hr, now = Date.now()) {
  return BOOKS.filter(b => !b.store || b.standing || now - Date.parse(b.seen) < (OFFER_DAYS + 1) * DAY).map(b => ({
    id: "free-" + b.title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/-$/, ""),
    owner: FREE_OWNER.id, kind: "book", status: b.store ? "want" : "done",
    title: b.title, creator: b.creator, year: b.year, description: hr ? b.hr : b.en, cover: b.cover || "", genres: b.genres,
    link: b.link, source: "", extra: { pages: b.pages || null, ...(b.series ? { series: b.series } : {}) }, ratings: [], comments: [],
    free: { store: !!b.store, standing: !!b.standing, seen: b.seen, where: b.where, lang: b.lang || "en" },
  }));
}
