const LANDMARK_CARDS = {
  'Aurobindo Bhavan': {
    id: 'aurobindo_bhavan',
    name: 'Aurobindo Bhavan',
    bengali: 'অরবিন্দ ভবন',
    subtitle: 'Central Administrative Building · Heritage Wing',
    blurb: 'Historic three-storey brick-and-cream administrative headquarters facing Gate 1 with twin corner turrets and arched verandahs.',
    photoUrl: '/assets/photos/aurobindo_bhavan.jpg',
  },
  'FETSU Union Room': {
    id: 'fetsu_union_room',
    name: 'FETSU Union Room',
    bengali: 'ফেটসু ইউনিয়ন রুম',
    subtitle: 'Faculty of Engineering & Technology Students’ Union',
    blurb: 'Lively student union hall beside Aurobindo Bhavan featuring Table Tennis, Carrom matches, notices, and adda.',
    photoUrl: '/assets/photos/fetsu_union_room.jpg',
  },
  'OAT (Open Air Theatre)': {
    id: 'oat',
    name: 'OAT (Open Air Theatre)',
    bengali: 'মুক্তমঞ্চ · যাদবপুর',
    subtitle: 'Cultural Heart of Jadavpur University',
    blurb: 'Semicircular stepped amphitheatre hosting Sanskriti, acoustic band evenings, street plays, and late-evening jams.',
    photoUrl: '/assets/photos/oat.jpg',
  },
  'Green Zone': {
    id: 'green_zone',
    name: 'Green Zone',
    bengali: 'গ্রিন জোন',
    subtitle: 'Neem Grove · Adda, Tea & Campus Politics',
    blurb: 'Shaded student congregation lawn famous for Cha-er Dokan cups, guitar strumming, debates, and wall murals.',
    photoUrl: '/assets/photos/green_zone.jpg',
  },
  'Main Playground': {
    id: 'main_playground',
    name: 'Main Playground',
    bengali: 'মূল ক্রীড়াঙ্গন',
    subtitle: '5v5 Pickup Football & Concrete Hangout Benches',
    blurb: 'Central JU sports ground ringed by floodlights, concrete benches, and non-stop late-afternoon football.',
    photoUrl: '/assets/photos/main_playground.jpg',
  },
  'Milan Da Canteen': {
    id: 'milan_da',
    name: 'Milan Da Canteen (AC Canteen)',
    bengali: 'মিলন দার ক্যান্টিন',
    subtitle: 'Amenity Centre Canteen · Hot Lebu Cha & Singara',
    blurb: 'Beloved campus canteen beside Gandhi Bhavan serving piping hot Matir Bhar Cha, singaras, and quick adda plates.',
    photoUrl: '/assets/photos/milan_da.jpg',
  },
  'Jheel Par': {
    id: 'jheel_par',
    name: 'Jheel Par',
    bengali: 'ঝিল পাড়',
    subtitle: 'Campus Lakefront Pergola & Benches',
    blurb: 'Breezy timber pergola overlooking lily pads and stone ghat steps on the campus pond.',
    photoUrl: '/assets/photos/jheel_par.jpg',
  },
  'Central Library': {
    id: 'central_library',
    name: 'Central Library',
    bengali: 'কেন্দ্রীয় গ্রন্থাগার',
    subtitle: 'Main Reading Hall & Digital Repository',
    blurb: 'Brise-soleil concrete study sanctuary opposite Green Zone, calm inside even during peak campus rush.',
    photoUrl: '/assets/photos/central_library.jpg',
  },
  'TEQIP Building': {
    id: 'teqip',
    name: 'TEQIP Building',
    bengali: 'টেকিপ ভবন',
    subtitle: 'Engineering & Research Annex',
    blurb: 'Modern multi-storey academic and research block overlooking Gandhi Bhavan plaza.',
    photoUrl: '/assets/photos/teqip.jpg',
  },
  'Gandhi Bhavan': {
    id: 'gandhi_bhavan',
    name: 'Gandhi Bhavan',
    bengali: 'গান্ধী ভবন',
    subtitle: 'Culture, Seminars & Student Gatherings',
    blurb: 'Colonnaded auditorium and seminar hall steps away from AC Canteen and TEQIP.',
    photoUrl: '/assets/photos/gandhi_bhavan.jpg',
  },
  'Subarna Jayanti Bhavan': {
    id: 'subarna_jayanti',
    name: 'Subarna Jayanti Bhavan',
    bengali: 'সুবর্ণ জয়ন্তী ভবন',
    subtitle: 'Golden Jubilee Academic Complex',
    blurb: 'Five-storey red-terracotta-accented academic wing along the northern campus stretch.',
    photoUrl: '/assets/photos/subarna_jayanti.jpg',
  },
  'Blue Earth Workshop': {
    id: 'blue_earth_workshop',
    name: 'Blue Earth Workshop',
    bengali: 'ব্লু আর্থ ওয়ার্কশপ',
    subtitle: 'Student Architecture & Maker Courtyard',
    blurb: 'Sawtooth skylight studio complex with cobalt industrial trusses near Main Playground.',
    photoUrl: '/assets/photos/blue_earth_workshop.jpg',
  },
};

export function lookupLandmarkCard(placeName) {
  if (!placeName) return LANDMARK_CARDS['Aurobindo Bhavan'];
  if (LANDMARK_CARDS[placeName]) return LANDMARK_CARDS[placeName];
  if (placeName.includes('OAT')) return LANDMARK_CARDS['OAT (Open Air Theatre)'];
  if (placeName.includes('AC Canteen') || placeName.includes('Milan')) return LANDMARK_CARDS['Milan Da Canteen'];
  if (placeName.includes('FETSU')) return LANDMARK_CARDS['FETSU Union Room'];
  return {
    id: 'ju_campus',
    name: placeName,
    bengali: 'যাদবপুর বিশ্ববিদ্যালয়',
    subtitle: 'Jadavpur University Main Campus',
    blurb: 'Walk around iconic landmarks, stop by stalls for hot Cha, or open the Campus Map [M] to fast travel.',
    photoUrl: '/assets/photos/ju_campus.jpg',
  };
}

export function createLandmarkPhotoModal() {
  const modal = document.getElementById('photo-modal');
  const closeBtn = document.getElementById('photo-close-btn');
  const bnEl = document.getElementById('photo-bn');
  const titleEl = document.getElementById('photo-title');
  const subEl = document.getElementById('photo-sub');
  const imgEl = document.getElementById('photo-img');
  const emptyEl = document.getElementById('photo-empty');
  const emptyNoteEl = document.getElementById('photo-empty-note');
  const blurbEl = document.getElementById('photo-blurb');

  let openState = false;

  function open(placeName) {
    const card = lookupLandmarkCard(placeName);
    if (bnEl) bnEl.textContent = card.bengali;
    if (titleEl) titleEl.textContent = card.name;
    if (subEl) subEl.textContent = card.subtitle;
    if (blurbEl) blurbEl.textContent = card.blurb;

    if (card.photoUrl && imgEl && emptyEl) {
      imgEl.alt = card.name;
      imgEl.onerror = () => {
        imgEl.style.display = 'none';
        emptyEl.style.display = 'flex';
        if (emptyNoteEl) {
          emptyNoteEl.textContent = `Ready for real photo (/assets/photos/${card.id}.jpg)`;
        }
      };
      imgEl.src = card.photoUrl;
      imgEl.style.display = 'block';
      emptyEl.style.display = 'none';
    } else if (imgEl && emptyEl) {
      imgEl.onerror = null;
      imgEl.removeAttribute('src');
      imgEl.style.display = 'none';
      emptyEl.style.display = 'flex';
      if (emptyNoteEl) {
        emptyNoteEl.textContent = `Ready for real photo (/assets/photos/${card.id}.jpg)`;
      }
    }

    openState = true;
    modal?.classList.add('open');
    return card;
  }

  function close() {
    openState = false;
    modal?.classList.remove('open');
  }

  closeBtn?.addEventListener('click', close);
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  window.addEventListener('keydown', (e) => {
    if (openState && e.code === 'Escape' && !e.repeat) {
      e.stopImmediatePropagation();
      close();
    }
  });

  return {
    open,
    close,
    isOpen: () => openState,
  };
}
