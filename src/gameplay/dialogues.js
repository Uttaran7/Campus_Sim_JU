export const ADDA_TOPICS = {
  canteen_cha: {
    id: 'canteen_cha',
    title: 'Milan Da Canteen Cha Summit',
    circleName: 'Pondside Neem Circle',
    startNode: 'n1',
    nodes: {
      n1: {
        speaker: 'Riju-da (Comparative Lit, Final Year)',
        line: '"Boss, aar shono — Central Canteen er lebu cha 5 taka theke 6 taka korbe shunchi! Without General Body Meeting! Ei ta toh direct assault on student proletariat, tai na?"',
        choices: [
          {
            label: '"Thik bolecho! Chal Aurobindo Bhavaner samne poster mari!"',
            next: 'n2_protest',
          },
          {
            label: '"Arre 1 taka inflation hedge — economics ta toh bojho dada."',
            next: 'n2_econ',
          },
          {
            label: '"Shudhu lebu cha noy, Singara-r size o komche — that is the real crisis!"',
            next: 'n2_singara',
          },
        ],
      },
      n2_protest: {
        speaker: 'Mimi-di (Sociology)',
        line: '"Poster toh marbo, kintu aage amar theke lighter ta ferot de! Last michil er por theke char-te BIC gayeb korechis tui. Manifesto pore likhbi, aage bhar-e ekta extra cha bol."',
        choices: [
          {
            label: '"Lighter pocket-e chiloh! Ei ne, peace treaty signed."',
            next: 'end_peace',
          },
          {
            label: '"Seized by the Red Guard for campus morale, didi."',
            next: 'end_cheer',
          },
          {
            label: '"Cha bolbo, kintu treat-ta Arts Faculty Union fund theke!"',
            next: 'end_cha',
          },
        ],
      },
      n2_econ: {
        speaker: 'Riju-da (Comparative Lit, Final Year)',
        line: '"Oi dekh, Engineer ese geche Adam Smith niye! Shon bhai, Jadavpur-e cha-er dam CPI inflation diye hoy na — cha-er dam bhangchur er mood diye fix hoy! Tui Jheel par-e giye supply curve aank."',
        choices: [
          {
            label: '"Fair point. Green Zone-e economy chole na, emotion chole."',
            next: 'end_cheer',
          },
          {
            label: '"Ami toh AC Canteen theke cold coffee niye aschi, bye."',
            next: 'end_coffee',
          },
          {
            label: '"Chal, du-cup black tea amar treat. Truce!"',
            next: 'end_cha',
          },
        ],
      },
      n2_singara: {
        speaker: 'Sayan (ETCE 3rd Year)',
        line: '"Bishoyta bangla-y bolli ekdom spot-on! Aage ekta singara-y du-bar bhaar-er cha shesh hoto, ekhon singara sesher aagei aloo sesh! Eita niye kintu kal Strike hobe."',
        choices: [
          {
            label: '"All-Campus Singara Audit Committee lagao!"',
            next: 'end_cheer',
          },
          {
            label: '"Monoshot Canteen theke toast niye esho, ami ekhon uthchi na."',
            next: 'end_peace',
          },
          {
            label: '"Ami khali cha-er partner, andoloner noy!"',
            next: 'end_cha',
          },
        ],
      },
      end_peace: {
        speaker: 'Mimi-di & Riju-da',
        line: '"Ebar thik line-e eshechis. Bos aaram kore, hawa ta kirokom jhhor-jhore dekchis Green Zone-e? Aaro ekta puff niye tarpor OAT-r dike jash."',
        choices: [],
      },
      end_cheer: {
        speaker: 'Whole Circle',
        line: '"HAA! Slogan ta bhalo dilo kintu — \'Aloo Komle Andolon Hobe!\' Kal Subarna Jayanti-r dewal-e chalk diye likhbo. Tui toh leader material hoye geli re!"',
        choices: [],
      },
      end_cha: {
        speaker: 'Riju-da',
        line: '"Ei toh bangali campus spirit! Dosh minute porei class ache, kintu cha na kheye keu uthche na. Classic Jadavpur."',
        choices: [],
      },
      end_coffee: {
        speaker: 'Whole Circle',
        line: '"Oreo Shake?? AC Canteen-er bourgeois element berie jaa ekhan theke! ...jaoar somoy amar jonno ekta lemon iced tea anish kintu."',
        choices: [],
      },
    },
  },

  wall_graffiti: {
    id: 'wall_graffiti',
    title: 'Wall Graffiti & Slogan Review',
    circleName: 'East Shade Circle',
    startNode: 'n1',
    nodes: {
      n1: {
        speaker: 'Anirban (Printmaking / Arts)',
        line: '"Dekh bhai, Tekka dewal-e kal raat-e laal-kalo calligraphy korlam — \'Canvas Na Cholbe, Kintu Chinta Cholbe\'. Kintu ekta senior bolche font ta beshi capitalist-serif lagche!"',
        choices: [
          {
            label: '"Brush stroke-e rebellion thakle serif-sans ke dekhe re!"',
            next: 'n2_art',
          },
          {
            label: '"Helvetica bole kichu hoy na dada, brush-stroke e revolutionary curve chai."',
            next: 'n2_font',
          },
          {
            label: '"Dewal-e na likhe GitHub README te likhle CV te lagto..."',
            next: 'n2_git',
          },
        ],
      },
      n2_art: {
        speaker: 'Torsha (History)',
        line: '"Exactly! Picasso-r Guernica niye keu typeface judge koreni! Ta chhara Green Zone-er ei neem gacher tolay boshe kriti judge kora ta ektu hypocrisy hoye jache na?"',
        choices: [
          {
            label: '"JU adda manei gentle self-aware hypocrisy, Torsha-di!"',
            next: 'end_art',
          },
          {
            label: '"Chal Blue Earth-e giye kichu paint kine ani kal sokaler jonno."',
            next: 'end_plan',
          },
          {
            label: '"Amar department er quiz ache, chere de..."',
            next: 'end_art',
          },
        ],
      },
      n2_font: {
        speaker: 'Anirban (Printmaking / Arts)',
        line: '"Haan bhai! Bangla typography-r kache Comic Sans o har manbe, Helvetica toh kon chhar! Tui kal raat 11tay paint bucket dhorbi toh Gate 4-er kache?"',
        choices: [
          {
            label: '"Done! Kintu sesh hole 8B te roll khawate hobe."',
            next: 'end_plan',
          },
          {
            label: '"Amar haath kanpe bhai, ami torch dhorbo shudhu."',
            next: 'end_art',
          },
          {
            label: '"Prothom brush Ami marbo, tarpor dekha jabe."',
            next: 'end_plan',
          },
        ],
      },
      n2_git: {
        speaker: 'Torsha (History)',
        line: '"Oi shon, TEQIP er chele ese geche! Ebar bolbe dewal-er upor QR code paint korte jate people can \'star the manifesto repo\'. Hahaha!"',
        choices: [
          {
            label: '"Actually idea ta baje na... open-source andolon!"',
            next: 'end_art',
          },
          {
            label: '"Na re, ami toh chalk-duster generation er manush."',
            next: 'end_plan',
          },
          {
            label: '"Haha, pull request pathabo manifesto-te."',
            next: 'end_art',
          },
        ],
      },
      end_art: {
        speaker: 'Anirban',
        line: '"Jai hok, ei bikel ta jomlo besh. Chora rod Green Zone-er pata bhed kore porche — eta nijei ekta painting re."',
        choices: [],
      },
      end_plan: {
        speaker: 'Torsha & Anirban',
        line: '"Deal pakka! Sandhye hole 8B bus stand theke ek plate egg roll mere tarpor asbo. Enjoy the smoke, bhai."',
        choices: [],
      },
    },
  },

  comrade_placements: {
    id: 'comrade_placements',
    title: 'Comrade vs. Placement Season',
    circleName: 'West Roots Circle',
    startNode: 'n1',
    nodes: {
      n1: {
        speaker: 'Subho (Mech Engg, 4th Year)',
        line: '"Ajeeb dilemma re! Sokal belay DSA sheet solve korlam — Dynamic Programming on Trees — aar bikel belay jhola bag niye Green Zone-e Chomsky discuss korchi. Am I a hypocrite?"',
        choices: [
          {
            label: '"Dialectical materialism manei toh duality! Crack the CTC, fund the union!"',
            next: 'n2_duality',
          },
          {
            label: '"Shudhu DP keno? Graph o kor, naito Whitefield-e chai bechte hobe!"',
            next: 'n2_graph',
          },
          {
            label: '"Campus-e sobai erokom — 4 tay michil, 7 tay LeetCode contest."',
            next: 'n2_leetcode',
          },
        ],
      },
      n2_duality: {
        speaker: 'Poulomi (Economics)',
        line: '"Haha, Champagne Socialism 101! Kintu sotti bolte ki, bangalir bhetore ei du-jon ekshathe bhalo thake — ek hath-e laptop sticker, onno hath-e Rabindrasangeet."',
        choices: [
          {
            label: '"Rabindrasangeet + Gold Flake = peak JU aesthetic."',
            next: 'end_zen',
          },
          {
            label: '"Chalo aaj ar LeetCode noy, aaj Jheel-er hawa khai."',
            next: 'end_chill',
          },
          {
            label: '"Ekdin ami nijer company te union banabo!"',
            next: 'end_zen',
          },
        ],
      },
      n2_graph: {
        speaker: 'Subho (Mech Engg, 4th Year)',
        line: '"Bhai Dijkstra toh Jadavpur campus er shortest path khujte giyei invent hoyechilo mone hoy! Aurobindo theke Subarna Jayanti jete giye keu konodin direct rasta pay na."',
        choices: [
          {
            label: '"Cycle thakle sob rasta shortest path!"',
            next: 'end_chill',
          },
          {
            label: '"Green Zone toh sabar BFS queue-er final destination."',
            next: 'end_zen',
          },
          {
            label: '"True! Gate 3 diye dhukle O(N^2) time lage."',
            next: 'end_chill',
          },
        ],
      },
      n2_leetcode: {
        speaker: 'Poulomi (Economics)',
        line: '"Shon, kal morning mock interview ache Subho-r, aar ekhono ekhane boshe Che Guevara-r biography niye debate korche. Eke ke samlabe?!"',
        choices: [
          {
            label: '"Interview-te bolbe: Time complexity O(revolution)."',
            next: 'end_zen',
          },
          {
            label: '"Good luck Subho-da! Placement lagle Milan-da te treat!"',
            next: 'end_chill',
          },
          {
            label: '"Chinta korish na, JU tag tai half interview."',
            next: 'end_chill',
          },
        ],
      },
      end_zen: {
        speaker: 'Subho',
        line: '"Besh bolechis bhai. Kichu tension komlo matha theke. Cholo ekhon ektu chupchap dhoya chara jak."',
        choices: [],
      },
      end_chill: {
        speaker: 'Poulomi & Subho',
        line: '"Ekdom! Placement hok ba na hok, Green Zone er ei 4 bochorer bikel gulo kono package dite parbe na."',
        choices: [],
      },
    },
  },

  fest_budget: {
    id: 'fest_budget',
    title: 'Sanskriti & OAT Sound Check Politics',
    circleName: 'Central Lawn Circle',
    startNode: 'n1',
    nodes: {
      n1: {
        speaker: 'Dipankar (FETSU Cultural Wing)',
        line: '"OAT-te Sanskriti-r main night-er line-up niye abar ghughu-basha jomeche! Ek dol bolche Folk-Rock chai, arek dol bolche Indie Bangla Band chara OAT bhore na!"',
        choices: [
          {
            label: '"Fossils ba Bhoomi na bajle OAT er cement e vibration ashe na boss!"',
            next: 'n2_rock',
          },
          {
            label: '"Sound check 3 ghonta delay hole sobai toh Aurobindo-r steps-ei boshe thakbe!"',
            next: 'n2_sound',
          },
          {
            label: '"Amader budget te toh du-ta Jhaal Muri thela aar ekta mic ashe shudhu..."',
            next: 'n2_budget',
          },
        ],
      },
      n2_rock: {
        speaker: 'Megha (English)',
        line: '"Tai toh! OAT er steps-e boshe jokhon hajar lok ekshathe chorus gay, tokhon kon politics, kon exam, sob udhao! Kintu backstage-e tea-flask tar daayitto kintu amar!"',
        choices: [
          {
            label: '"Stage er pashe ami light rig sambhale debo!"',
            next: 'end_fest',
          },
          {
            label: '"Sobcheye bhalo seat oi uporer ledge-ta — puro campus dekha jay."',
            next: 'end_oat',
          },
          {
            label: '"Rock + Baul fusion korle du-dol-i khushi!"',
            next: 'end_fest',
          },
        ],
      },
      n2_sound: {
        speaker: 'Dipankar',
        line: '"Haha, 6:00 PM show maane 8:45 PM opening announcement! Ar tar majhkhane \'Testing 1-2-3\' shunlei sobai tali marte shuru kore."',
        choices: [
          {
            label: '"Se-i toh asli warmth, corporate show-te kothay pabi?"',
            next: 'end_oat',
          },
          {
            label: '"Sound engineer-der age cha khawao, sob thik time-e cholbe!"',
            next: 'end_fest',
          },
          {
            label: '"Delay manei aaro 2 ghonta Jheel Par-e adda!"',
            next: 'end_oat',
          },
        ],
      },
      n2_budget: {
        speaker: 'Megha & Dipankar',
        line: '"Budget kom thakleo Sanskriti kokhono thameni! Aluminum alumni-ra sponsor korbe, na hole student collection ache toh!"',
        choices: [
          {
            label: '"Count me in for 100 taka coupon!"',
            next: 'end_fest',
          },
          {
            label: '"Ami toh main playground theke sound shune enjoy korbo."',
            next: 'end_oat',
          },
          {
            label: '"Jadavpur spirit manei zero budget-e world-class festival!"',
            next: 'end_fest',
          },
        ],
      },
      end_fest: {
        speaker: 'Dipankar',
        line: '"Bindaas! Raat-e OAT-te dekha hoche tahole. Cycle ta main playground-er kache lock kore ashish!"',
        choices: [],
      },
      end_oat: {
        speaker: 'Megha',
        line: '"Thik bolechis. Jao ebar ektu OAT-r dike ghoro ba football match ta dekhe asho!"',
        choices: [],
      },
    },
  },

  monsoon_michil: {
    id: 'monsoon_michil',
    title: 'Exam Schedule & Torchlight Michil',
    circleName: 'Blue Earth Trail Circle',
    startNode: 'n1',
    nodes: {
      n1: {
        speaker: 'Kaushik (Physics)',
        line: '"Shono news: Semester er routine ek soptaho aage tene anar kotha bhabche! Amar lab record half o lekha hoyni. Kal bikal 4-tay Aurobindo Bhavan portico-te sobai dhorno diche!"',
        choices: [
          {
            label: '"Exam pichhate gele prothom line-e ami thakbo, dada!"',
            next: 'n2_join',
          },
          {
            label: '"Tora michil kor, ami Central Library 2nd floor-e AC-te boshe porchi."',
            next: 'n2_lib',
          },
          {
            label: '"Portico-r samne borsha-y bheja michil = JU bucket list item!"',
            next: 'n2_rain',
          },
        ],
      },
      n2_join: {
        speaker: 'Kaushik',
        line: '"Ekdom! Dean-sir jokhon baranda theke hashen ar bolen \'Ek soptaho extension dilam, ebar toh class kor\', oi moment tai toh sob!"',
        choices: [
          {
            label: '"Haha! JU te teacher-student relation tai alada."',
            next: 'end_campus',
          },
          {
            label: '"Extension peyeo exam-er ager raat-ei porbo, that is tradition."',
            next: 'end_campus',
          },
          {
            label: '"Aage ei adda ta sesh hok, tarpor slogan practice!"',
            next: 'end_smoke',
          },
        ],
      },
      n2_lib: {
        speaker: 'Rupsa (Chemistry)',
        line: '"Cheater! Slogan amra dibo, extension-ta tui o pabi, aar Library te boshe bose graph plot korbi! Kintu ferar somoy Blue Earth theke amar drawing board ta niye ashish!"',
        choices: [
          {
            label: '"Thik ache didi, library ferry service amar!"',
            next: 'end_campus',
          },
          {
            label: '"Okay fine, 15 minute er jonno michil-e jabo!"',
            next: 'end_smoke',
          },
          {
            label: '"Physics-Chemistry mile toh pure bonding!"',
            next: 'end_campus',
          },
        ],
      },
      n2_rain: {
        speaker: 'Rupsa & Kaushik',
        line: '"Kalbaishakhi ashle toh kothai nei! Sob gach nache, Green Zone-e mati-r gondho beroy, ar ek dol lok kagojer nouka bhasay pukur-e!"',
        choices: [
          {
            label: '"Ei weather-e du-cup adrak cha na hole choli na!"',
            next: 'end_smoke',
          },
          {
            label: '"Chalo, campus-er Sob ghat ghorar time holo!"',
            next: 'end_campus',
          },
          {
            label: '"Shobcheye sundor campus, baromas."',
            next: 'end_campus',
          },
        ],
      },
      end_campus: {
        speaker: 'Whole Circle',
        line: '"Haan bhai — \'Ekhanei boyos mishe jay\'! Aaro ekbar asho adda dite Green Zone-e!"',
        choices: [],
      },
      end_smoke: {
        speaker: 'Kaushik',
        line: '"Relax kore ne bhai. Hawa dichhe darun, cigarette er ember ta ektu jwole ne."',
        choices: [],
      },
    },
  },
};
