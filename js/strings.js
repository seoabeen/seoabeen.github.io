// 게임 속 모든 문구 (영어 EN / 한국어 KO). 여기만 고치면 화면 글자가 바뀝니다.
// {name}, {n} 같은 부분은 게임이 자동으로 채워 넣습니다.
// 언어는 아빠 메뉴(톱니바퀴 → 비밀번호) → Settings 탭에서만 바꿀 수 있어요.

const EN = {
  vname: '{v} Village',
  badge: "✨ SEOABEEN'S PET ADVENTURE · 200 pets ✨",
  mis: {
    hidden: '{v} hidden eggs', hiddenDesc: 'Look behind houses, in bushes, corners and inside buildings.', found: '{n}/{m} found',
    babyDesc: 'Talk to the crying baby pet and bring it to its mom.', babyReward: 'Reward: egg + snack',
    ninja: 'Ninja traces', ninjaDesc: 'Find 3 shadow footprints in a village to get its Ninja Egg.',
    mapDesc: 'One piece hides in each village per day. Then dig at the X!', mapReward: 'Reward: Rare or better egg',
    delivery: 'Delivery', deliveryGo: 'Talk to a trainer there.', deliveryReward: 'Reward: stardust + snacks', deliveryStart: 'Talk to the postman in a village.',
    photoDesc: 'Put them in your team and take a photo at the playground.', photoReward: 'Reward: 30 stardust + stamp',
    rainbow: 'Rainbow', rainbowDesc: 'After rain, follow the rainbow to its end!', rainbowReward: 'Reward: egg (sometimes shiny)',
    coopDesc: 'Finish a mission together (Play Together) or get a star from Dad.', coopReward: '5 stars → a big egg!',
    req: '{n} {v} pets together', xWaiting: 'The X is waiting for you!', look: 'Look!', mommy: 'Mommy?',
  },
  ui: {
    search: 'Search name or number...', notMetToast: '#{id} — Not met yet! Look in {v}.',
    tabPets: '🐾 Pets', tabEggs: '🥚 Eggs ({n})', tabSnacks: '🍪 Snacks', tabFurn: '🛋️ Furniture', tabAcc: '🎀 Accessories',
    walkTogether: 'Walk together', eggName: '{v} egg', eggKinds: { ninja: 'Ninja', rainbow: 'Rainbow', treasure: 'Treasure', celestial: 'Celestial' },
    houseHint: 'Go into your house and press 🛋️ Decorate to place furniture.',
    shopAcc: '🎀 Pet Accessories', shopFurn: '🛋️ Furniture', have: 'Have ×{n}', special: { hat: 'Special Hat {n}', face: 'Special Glasses {n}', neck: 'Special Scarf {n}' },
    hat: '🎩 Hat', face: '👓 Face', neck: '🧣 Neck', design: 'Design {n}', styleHint: 'You can see your house color and effect in the Central Plaza.',
    tapPet: '👆 Tap a pet!', music: '🎵 Music', sound: '🔊 Sound',
    dreamEx: 'e.g. rainbow wings', dreamName: 'Name', dreamDefault: 'Dreamy',
    furniture: ['Chair', 'Table', 'Plant', 'Shelf', 'Bed', 'Lamp', 'Cushion'], furnFile: 'Furniture {n}',
  },
  pp: {
    cloud: 'ONLINE (same on every device)', testCoop: 'Test the team mission', testCoopInfo: 'Start with "Play together" on the title screen. On a keyboard, Seoah = WASD + E and Seobeen = arrow keys + Enter, so one grown-up can move both. On iPad, use the left and right halves of the screen.', testBigEgg: 'Drop the big egg here now', testDream: 'Open a Dream Egg now', testNeedTwo: 'You are playing alone. Go back to the title and pick "Play together" to push it with two players!', resetAll: 'Start over (reset everything)', resetAllQ: 'Erase ALL progress for Seoah, Seobeen and Guest and start from the beginning?', resetAllDone: 'Everything was reset. Start a new adventure!', resetAllInfo: 'Pets, eggs, stardust, houses and family stars are erased. Dad PIN, sound and language stay.',
    to: 'To:', dropBig: '🥚 Drop big egg now', facing: '🧭 3D facing (if models look sideways)',
    petTurn: '🐾 Pets +90° (now {n}°)', charTurn: '🧒 Characters +90° (now {n}°)', files: '📦 Files',
    filesInfo: 'Pets 3D: {a}/200 · Pictures: {b}/200 · Saving: {c}', on: 'PC (home)', off: 'this device only',
    language: '🌐 Game language', langChanged: 'Language changed!',
    resetChar: 'Choose character again', resetCharDone: '{name} will choose a character next time.',
    layout: '🗺️ Village layout', layoutInfo: 'Pick a village. Drag houses, trees and water dots on its picture, then Save and visit it.', edited: 'edited',
  },
  chest: { open: 'Open the treasure chest', got: 'You found {what}!' },
  res: { stars: 'Family stars: earn them by doing missions together. Collect 5 for a giant egg!', dust: 'Stardust: spend it at the Shop on accessories, furniture and house styles.', dex: 'Pets found in your Pet Book (out of 200).', dustN: '{n} stardust' },
  bond: {
    title: 'Friendship rewards', gift: '{pet} found {what} for you!', nick: 'Nickname', nickPh: 'Give a nickname', save: 'Save', saved: 'Nickname saved!',
    aura: 'Bestie aura', on: 'On', off: 'Off',
    tiers: ['First trick + happy hops', 'Nickname + walk 12% faster together', 'Treasure radar ❗ + glowing footprints', 'Walk gifts + heart pose photos (+20 ⭐)', 'Bestie! Aura + crown'],
    up: '{pet} loves you more! New reward: {perk}', bestie: '👑 {pet} is your BESTIE now!', bestieGift: 'Gifts: a {v} egg, ⭐ 50 and the Bestie Ribbon!',
  },
  pickChar: 'Choose your character, {name}!', pickTaken: 'taken', back: 'Back',
  ed: {
    save: '💾 Save', visit: '🚶 Go there', reset: '↩️ Default', copy: '📋 Copy code', add: 'Tap to add:', addNone: '— move only —', eggSpot: 'egg spot',
    del: '🗑️ Delete', plaza: 'Plaza size', show: 'Water · paths · bridges', hint: 'Drag the dots. Pick something in “Tap to add” and tap an empty place to add it.',
    saved: 'Saved! Visit the village to see it.', saveFirst: 'Save first, then visit.', resetAsk: 'Go back to the default layout?', resetDone: 'Back to default.',
    copied: 'Copied & downloaded! Send it to Claude to make it the default.', cantDel: 'Pick a tree, egg, bridge or a corner dot to delete.', unsaved: 'Close without saving?', custom: 'edited',
  },

  title: "SEOABEEN'S PET ADVENTURE",
  tapToStart: 'Tap to Start!',
  chooseProfile: 'Pick who is playing, then explore the plaza and 10 villages!',
  profileDesc: { seoah: "Seoah's house owner. Explore with your partner pet!", seobin: "Seobeen's house owner. Explore with your partner pet!", guest: 'A visiting friend! Look around and have fun.' },
  startAs: 'Play as {name} ▶',
  net: { elsewhere: 'somewhere else', here: '{name} is here!', cam: ['Normal view', 'Look far', 'From above'], install: 'Install as a desktop app' },
  zone: { plaza: 'Central Plaza', seoahHouse: "Seoah's House", seobinHouse: "Seobeen's House", nest: 'Egg Nest' },
  goalLabel: 'Current adventure (tap for missions)',
  goal: {
    dream: 'A Dream Egg is waiting! Tap here.',
    bigEgg: 'A BIG egg fell in {v} Village! Roll it together.',
    eggs: 'You have {n} egg(s)! Tap here or open your bag to hatch.',
    delivery: 'Deliver the package to {v} Village.',
    dig: 'Your treasure map is complete! Find the X and dig.',
    explore: 'Explore the villages and find hidden eggs!',
  },
  dock: { missions: 'Missions', map: 'Map', album: 'Album', dex: 'Pet Book', team: 'My Team', shop: 'Shop', bag: 'My Bag' },
  backToPlaza: '◀ Plaza',
  whoIsPlaying: 'Who is playing today?',
  playTogether: 'Play Together',
  playTogetherSub: 'Seoah + Seobeen on one screen',
  welcomeBack: 'Welcome back, {name}!',
  missedYou: '{pet} missed you so much!',
  loginGift: 'A present for you! You got {n} egg(s).',

  menu: { map: 'Map', dex: 'Pet Book', team: 'My Team', album: 'Album', shop: 'Shop', bag: 'Bag',
          hatch: 'Hatch', promise: 'Promises', bedtime: 'Bedtime', parent: 'Grown-ups', house: 'My House' },

  map: { here: 'You are here', bigEggHere: 'Big egg!', title: 'Where shall we go?', progress: '{n}/20', bigEgg: 'A big egg fell here!', playground: 'Playground', myHouse: 'My House', village: '{v} map', world: '🌍 World map', you: 'You' },

  village: {
    enter: 'Welcome to {v} Village!',
    eggFound: 'You found a hidden {v} egg!',
    allEggsFound: 'You found every hidden egg here! More will hide by tomorrow.',
    exit: 'Back to the map?', door: 'Go inside', talk: 'Talk', pick: 'Pick up', dig: 'Dig!',
  },

  hatch: {
    title: 'Egg Nest', noEggs: 'No eggs yet. Look around the villages!',
    tap: 'Tap the egg 5 times!', tapsLeft: '{n} more taps!',
    next: 'Next egg', goPlaza: 'Go to the plaza', goVillage: 'Back to {v}', goHouse: 'Back to my house', partnerNow: '💗 {pet} is your partner now! It will follow you everywhere.', allDone: 'All eggs hatched! Let\'s go on an adventure!',
    newPet: 'NEW! {pet} joined your Pet Book!',
    dup: 'Double Delight! {pet} says hi again and gives you {n} stardust!',
    shiny: 'WOW! A shiny {pet}!',
    toTeam: 'Add to Team', toPartner: 'Make Partner', ok: 'Yay!',
  },

  dex: {
    title: 'Pet Book', mine: 'My Book', sibling: "{name}'s Book", all: 'All', shiny: 'Shiny',
    count: '{n} / 200', unknown: '???', notMet: 'Not met yet',
  },

  card: {
    grade: 'Grade', element: 'Element', friendship: 'Friendship', favSnack: 'Favorite snack',
    favSpot: 'Favorite petting spot', ribbon: 'Friendship Ribbon (traded)',
    partner: 'Make Partner', team: 'Add to Team', decorate: 'Dress Up', undo: 'Undo trade',
    isPartner: 'Partner', inTeam: 'In Team', dream: 'Dream Pet (shared by both)',
  },

  team: {
    title: 'My Team', partner: 'Partner', slots: 'Team ({n}/6)', full: 'Team is full! Who should take a break?',
    goHome: '{pet} went home to {v} Village to play.', empty: 'Empty',
    playground: 'Go to Playground', swap: 'Swap',
  },

  play: {
    pet: 'Pet', snack: 'Snack', ball: 'Ball', trick: 'Trick', photo: 'Take Photo', bedtime: 'Bedtime',
    learned: '{pet} learned "{trick}"!', tricks: ['Sit', 'Paw', 'Spin', 'Jump'],
    noSnack: 'No snacks left. Missions give snacks!',
    loveSpot: '{pet} loves being petted on the {spot}!',
    spots: ['head', 'chin', 'tummy'],
    goodnight: 'Good night, everyone! See you next time!',
  },

  shop: { title: 'Accessory Shop', buy: 'Buy', owned: 'Owned', notEnough: 'Not enough stardust yet!',
          bought: 'You bought {item}!', wear: 'Wear', remove: 'Take off', choosePet: 'Who will wear it?',
          hello: 'Welcome, darling! Look at these cute things!' },

  bag: { title: 'Bag', snacks: 'Snacks', accessories: 'Accessories', eggs: 'Eggs' },

  album: { title: 'Photo Album', empty: 'No photos yet. Take one at the playground!', saved: 'Photo saved!',
           request: 'Photo request: {req}', stamp: 'Mission stamp!' },

  board: {
    title: 'Mission Board',
    ninja: 'Ninja Traces: {n}/3', map: 'Treasure Map: {n}/4', baby: 'Lost baby pet: find its mom!',
    delivery: 'Delivery to {v} Village', rainbow: 'Follow the rainbow!', photo: 'Photo: {req}',
    coop: 'Team Stars: {n}/5', none: 'No missions right now.',
  },

  mission: {
    ninjaTrace: 'A ninja footprint! ({n}/3)',
    ninjaEgg: 'You found all the ninja traces! You got a NINJA EGG!',
    babyCry: 'Mommy... where are you?',
    babyFollow: 'The baby pet is following you!',
    babyHome: 'You found its mom! Thank you!',
    mapPiece: 'A treasure map piece! ({n}/4)',
    mapDone: 'The map is complete! Look for the X!',
    treasure: 'TREASURE! You got a special egg!',
    rainbow: 'You reached the end of the rainbow!',
    deliveryGot: 'Please take this to my friend in {v} Village!',
    deliveryDone: 'Thank you for the delivery!',
    coopStar: 'Great teamwork! You got a Team Star!',
  },

  npc: {
    tradedToday: 'Thanks for trading! See you tomorrow 👋',
    shopkeeper: ['Welcome, darling!', 'Stardust makes everything cuter!'],
    explorer: ['Psst! I hid map pieces in every corner.', 'Find 4 pieces, then dig at the X!', 'Ninjas leave shadow footprints...'],
    postman: ['Special delivery!', 'Could you help me deliver this?'],
    elder: ['Eggs love to hide behind houses and in corners.', 'Legendary pets are shy. Keep hatching!', 'Bring a friend to roll the big egg!'],
    friendHi: ["Hi! I'm {name}!", 'Nice to meet you!', 'Want to see my pet?'],
    tradeAsk: "I'm looking for a {el} pet! I can give you my {pet}.",
    tradeNone: "Your pets are lovely! Let's trade another time.",
    thanks: 'Thank you! I will take good care of {pet}!',
  },

  trade: { noMine: 'You have no pets you can trade. (Your partner pet stays with you.)', noPetsSay: '{name}: "You have no pets to trade! Come back with more~"', noPetsNpc: 'You have no pets to trade~ Come again!',
    tabSibling: '👧👦 Seoah ⇄ Seobeen', tabTrainer: '🚶 Trainers', send: 'Send request', waiting: 'Waiting for {name}...', refused: '{name} said "Maybe next time!"', refusedTitle: 'Trade declined.', success: 'Trade successful!', cancel: 'Cancel', cancelled: 'Trade request cancelled.',
    noTrainers: 'Talk to trainers in the villages to trade with them!', theirPets: "{name}'s pets", yourPets: 'Your pets', pickBoth: 'Pick a pet on both sides!', wants: '{name} likes {el} pets.',
    title: 'Pet Trade', yours: 'Yours', theirs: 'Theirs', confirm: 'OK!', cancel: 'Not now',
    warn: 'These are very different grades. Are you sure?',
    done: '{pet} is now your pet!',
    sibling: 'Trade with {name}', pick: 'Pick a pet', waitBoth: 'Both friends must press OK.',
    notTradable: 'Partner and Dream pets cannot be traded.',
    undone: 'Trade undone.',
  },

  coop: {
    starTitle: 'Team Stars', bigEggFell: 'A BIG egg fell in {v} Village!',
    push: 'Push together!', needTwo: 'It is too heavy for one! Bring your sibling!', almost: 'Almost! Push it right into the middle of the nest!',
    nestHere: 'Roll it to the golden nest by the fountain!',
    dreamEgg: 'The big egg became a DREAM EGG!',
    feature: 'Tell me one thing about your dream pet!', yourTurn: "{name}'s turn", together: 'Together!',
    nameIt: 'What is its name?', sleepWait: 'It will wake up tomorrow morning!',
    speak: '🎤 Say it',
  },

  promise: { title: 'Promises', check: 'What did you do today?', call: 'Call Dad!', limit: "That's all for today!",
             got: 'Dad gave you an egg!' },

  parent: {
    title: 'Grown-ups Only', enterPin: 'Enter the 4-digit code', wrong: 'Wrong code',
    give: 'Give', eggs: 'Eggs', stardust: 'Stardust', stars: 'Team Star', promises: 'Promises',
    limit: 'Daily limit', dream: 'Dream Pets', approve: 'Approve', settings: 'Settings',
    changePin: 'Change code', saved: 'Saved', uploadImage: 'Upload picture', copyPrompt: 'Copy prompt',
    resetProfile: 'Reset profile', confirmReset: 'Really erase everything for {name}?',
    noDream: 'No dream pets waiting.', given: 'Given!',
  },

  house: { title: 'My House', exterior: 'House Design', color: 'House Color', effect: 'House Effect', floor: 'Floor', wall: 'Wallpaper', window: 'Window', out: 'Exit', furniture: 'Furniture', place: 'Pick furniture, then tap the floor', remove: 'Tap furniture to turn or move it', done: 'Done',
           deco: '🛋️ Decorate', style: '✨ House Style', exit: '🚪 Back to Plaza', using: 'Using', pick: 'Choose', noneLeft: 'You have none left. Buy more at the Shop!', visiting: "You're visiting! Only the owner can decorate.", applied: 'Applied!', size: 'Room Size', sizeDone: 'Your room got bigger!', moveHint: 'Tap the floor to move it', turnBack: 'Turn around', putAway: 'Put away' },
  settings: { title: 'Settings & Grown-ups', profile: 'Change player', profileSub: 'Go back to the player select screen', lockTitle: 'Grown-ups menu (code needed)', open: 'Open' },
  common: { none: 'Nobody here yet!', loading: 'Loading...', close: 'Close', yes: 'Yes', no: 'No', back: 'Back', next: 'Next', ok: 'OK', saved: 'Saved!' },
};

// ---------- 한국어 ----------
const KO = {
  vname: '{v}마을',
  badge: "✨ SEOABEEN'S PET ADVENTURE · 200종 수집 ✨",
  tapToStart: '화면을 눌러서 시작!',
  chooseProfile: '누가 놀지 고르고, 중앙 광장과 10개 마을을 탐험해 보세요!',
  profileDesc: { seoah: '서아의 집 주인 · 단짝 펫과 함께 탐험해요!', seobin: '서빈의 집 주인 · 단짝 펫과 함께 탐험해요!', guest: '놀러 온 친구 체험 모드! 가볍게 둘러봐요.' },
  startAs: '{name}, 시작! ▶',
  net: { elsewhere: '다른 곳', here: '{name}(이)가 왔어요!', cam: ['기본 시점', '멀리 보기', '위에서 보기'], install: '바탕화면 앱으로 설치' },
  zone: { plaza: '중앙 광장', seoahHouse: '서아의 집', seobinHouse: '서빈의 집', nest: '알 둥지' },
  goalLabel: '진행 중인 모험 (누르면 미션 보기)',
  goal: { dream: '상상의 알이 기다리고 있어요! 여기를 눌러요.', bigEgg: '{v}마을에 큰 알이 떨어졌어요! 같이 굴려요.', eggs: '알이 {n}개 있어요! 여기나 가방을 눌러 부화시켜요.',
          delivery: '{v}마을에 소포를 배달해요.', dig: '보물 지도 완성! X 표시를 찾아서 파 보세요.', explore: '마을을 탐험하며 숨은 알을 찾아요!' },
  dock: { missions: '미션', map: '지도', album: '사진첩', dex: '도감', team: '우리 팀', shop: '상점', bag: '내 가방' },
  backToPlaza: '◀ 광장',
  whoIsPlaying: '오늘은 누가 놀까요?', playTogether: '같이 놀기', playTogetherSub: '서아 + 서빈 한 화면에서',
  welcomeBack: '{name}, 어서 와!', missedYou: '{pet}이(가) 엄청 보고 싶었대요!', loginGift: '선물이에요! 알을 {n}개 받았어요.',
  menu: { map: '지도', dex: '도감', team: '우리 팀', album: '사진첩', shop: '상점', bag: '가방', hatch: '알 부화', promise: '약속', bedtime: '잘 시간', parent: '어른 메뉴', house: '내 집' },
  map: { here: '여기 있어요', bigEggHere: '큰 알!', title: '어디로 갈까요?', progress: '{n}/20', bigEgg: '여기에 큰 알이 떨어졌어요!', playground: '놀이터', myHouse: '내 집', village: '{v} 지도', world: '🌍 세계 지도', you: '나' },
  village: { enter: '{v}마을에 온 걸 환영해!', eggFound: '숨어 있던 {v} 알을 찾았어요!', allEggsFound: '여기 숨은 알을 모두 찾았어요! 내일 또 숨어 있을 거예요.',
             exit: '지도로 돌아갈까요?', door: '들어가기', talk: '말 걸기', pick: '줍기', dig: '파기!' },
  hatch: { title: '알 둥지', noEggs: '아직 알이 없어요. 마을을 둘러봐요!', tap: '알을 톡톡 5번 두드려요!', tapsLeft: '{n}번 더!',
           newPet: '새 친구! {pet}이(가) 도감에 등록됐어요!', dup: '또 만났네! {pet}이(가) 반가워하며 별가루 {n}개를 선물했어요!', shiny: '우와! 반짝이 {pet}!',
           toTeam: '팀에 넣기', toPartner: '단짝으로', ok: '야호!',
           next: '다음 알 깨기', goPlaza: '광장으로 가기', goVillage: '{v}(으)로 돌아가기', goHouse: '내 집으로 돌아가기', partnerNow: '💗 {pet}이(가) 내 단짝이 됐어요! 이제 어디든 따라다녀요.', allDone: '알을 다 깼어요! 이제 모험을 떠나요!' },
  dex: { title: '도감', mine: '내 도감', sibling: '{name}의 도감', all: '전체', shiny: '반짝이', count: '{n} / 200', unknown: '???', notMet: '아직 못 만났어요' },
  card: { grade: '등급', element: '속성', friendship: '친밀도', favSnack: '좋아하는 간식', favSpot: '좋아하는 쓰다듬기 부위', ribbon: '우정 리본 (교환으로 받음)',
          partner: '단짝으로', team: '팀에 넣기', decorate: '꾸미기', undo: '교환 되돌리기', isPartner: '단짝', inTeam: '팀에 있음', dream: '상상 펫 (둘이 함께 가져요)' },
  team: { title: '우리 팀', partner: '단짝', slots: '팀 ({n}/6)', full: '팀이 꽉 찼어요! 누구랑 자리를 바꿀까?', goHome: '{pet}은(는) {v}마을로 놀러 갔어요.', empty: '빈 자리', playground: '놀이터로 가기', swap: '바꾸기' },
  play: { pet: '쓰다듬기', snack: '간식', ball: '공놀이', trick: '재주', photo: '사진 찍기', bedtime: '재우기', learned: '{pet}이(가) "{trick}"을(를) 배웠어요!',
          tricks: ['앉아', '손', '빙글', '점프'], noSnack: '간식이 없어요. 미션에서 받을 수 있어요!', loveSpot: '{pet}은(는) {spot} 쓰다듬는 걸 제일 좋아해요!',
          spots: ['머리', '턱', '배'], goodnight: '모두 잘 자! 다음에 또 만나!' },
  shop: { title: '별빛 상점', buy: '사기', owned: '가지고 있음', notEnough: '별가루가 아직 부족해요!', bought: '{item}을(를) 샀어요!', wear: '입히기', remove: '벗기기',
          choosePet: '누구에게 입힐까?', hello: '어서 오렴! 귀여운 게 잔뜩 있단다!' },
  bag: { title: '가방', snacks: '간식', accessories: '소품', eggs: '알' },
  album: { title: '사진첩', empty: '아직 사진이 없어요. 놀이터에서 찍어 봐요!', saved: '사진 저장!', request: '사진 의뢰: {req}', stamp: '미션 도장!' },
  board: { title: '미션 게시판', ninja: '닌자 흔적: {n}/3', map: '보물 지도: {n}/4', baby: '길 잃은 아기 펫: 엄마를 찾아 주세요!', delivery: '{v}마을로 배달',
           rainbow: '무지개를 따라가요!', photo: '사진: {req}', coop: '협동 별: {n}/5', none: '지금은 미션이 없어요.' },
  mission: { ninjaTrace: '닌자 발자국 발견! ({n}/3)', ninjaEgg: '닌자 흔적을 모두 찾았어요! 닌자 알 획득!', babyCry: '엄마… 어디 있어요?', babyFollow: '아기 펫이 따라와요!',
             babyHome: '엄마를 찾았어요! 고마워요!', mapPiece: '보물 지도 조각! ({n}/4)', mapDone: '지도 완성! X 표시를 찾아요!', treasure: '보물이다! 특별한 알을 받았어요!',
             rainbow: '무지개 끝에 도착했어요!', deliveryGot: '이걸 {v}마을 친구에게 전해 줄래?', deliveryDone: '배달해 줘서 고마워!', coopStar: '멋진 협동! 협동 별을 받았어요!' },
  npc: {
    tradedToday: '교환 고마워! 내일 또 만나 👋', shopkeeper: ['어서 오렴!', '별가루로 뭐든 더 귀여워진단다!'],
         explorer: ['쉿! 지도 조각을 구석구석 숨겨 놨지.', '조각 4개를 모으면 X 표시를 파 보렴!', '닌자는 그림자 발자국을 남긴단다…'],
         postman: ['특급 배달이요!', '이 소포 배달 좀 도와줄래?'],
         elder: ['알은 집 뒤나 구석에 잘 숨는단다.', '전설 펫은 수줍음이 많아. 계속 부화시켜 보렴!', '큰 알은 친구랑 같이 굴려야 해!'],
         friendHi: ['안녕! 나는 {name}야!', '만나서 반가워!', '내 펫 볼래?'], tradeAsk: '{el} 펫을 찾고 있어! 내 {pet}이랑 바꿀래?',
         tradeNone: '네 펫들 정말 귀엽다! 다음에 바꾸자.', thanks: '고마워! {pet} 잘 돌봐 줄게!' },
  trade: { noMine: '바꿔 줄 수 있는 펫이 없어요. (짝꿍 펫은 교환할 수 없어요) 알을 더 부화시켜 봐요!', noPetsSay: '{name}: "너는 교환할 펫이 없잖아! 펫을 더 모아서 다시 와~"', noPetsNpc: '교환할 펫이 없잖아~ 다음에 또 와!', tabSibling: '👧👦 서아 ⇄ 서빈', tabTrainer: '🚶 트레이너', send: '요청 보내기', waiting: '{name}의 대답을 기다리는 중…', refused: '{name}: "다음에 바꾸자!"', refusedTitle: '거래가 거절되었어요.', success: '교환에 성공했어요!', cancel: '취소', cancelled: '거래 요청을 취소했어요.',
           noTrainers: '마을에서 트레이너에게 말을 걸면 교환할 수 있어요!', theirPets: '{name}의 펫', yourPets: '내 펫', pickBoth: '양쪽 펫을 하나씩 골라요!', wants: '{name}: "나는 {el} 펫이 좋아!"',
           title: '펫 교환', yours: '내 것', theirs: '상대', confirm: '좋아!', cancel: '다음에', warn: '등급 차이가 커요. 정말 바꿀까요?',
           done: '{pet}이(가) 이제 내 펫이 됐어요!', sibling: '{name}와(과) 교환', pick: '펫을 골라요', waitBoth: '둘 다 "좋아!"를 눌러야 해요.',
           notTradable: '단짝과 상상 펫은 교환할 수 없어요.', undone: '교환을 되돌렸어요.' },
  coop: { starTitle: '협동 별', bigEggFell: '{v}마을에 큰 알이 떨어졌어요!', push: '같이 밀어요!', needTwo: '혼자는 너무 무거워! 동생(누나)을 불러 와!', almost: '거의 다 왔어! 둥지 한가운데로 쏙 밀어 넣자!',
          nestHere: '분수 옆 황금 둥지까지 굴려요!', dreamEgg: '큰 알이 상상의 알로 변했어요!', feature: '상상 펫의 특징을 하나 말해 줘!', yourTurn: '{name} 차례',
          together: '둘이 같이!', nameIt: '이름은 뭘로 할까?', sleepWait: '내일 아침에 깨어날 거예요!', speak: '🎤 말하기' },
  parent: { title: '어른 전용', enterPin: '4자리 비밀번호를 눌러 주세요', wrong: '비밀번호가 틀렸어요', give: '지급', eggs: '알', stardust: '별가루', stars: '협동 별',
            dream: '상상 펫', approve: '승인', settings: '설정', changePin: '비밀번호 바꾸기', saved: '저장했어요', uploadImage: '그림 올리기', copyPrompt: '프롬프트 복사',
            resetProfile: '프로필 초기화', confirmReset: '{name}의 기록을 정말 모두 지울까요?', noDream: '기다리는 상상 펫이 없어요.', given: '지급했어요!' },
  house: { title: '내 집', exterior: '집 디자인', color: '집 색', effect: '집 효과', floor: '바닥', wall: '벽지', window: '창문', out: '나가기', furniture: '가구', place: '가구를 고르고 바닥을 눌러요', remove: '놓인 가구를 누르면 돌리거나 옮길 수 있어요', done: '완료',
           deco: '🛋️ 가구 배치', style: '✨ 집 꾸미기', exit: '🚪 광장으로 나가기', using: '적용 중', pick: '선택', noneLeft: '남은 게 없어요. 상점에서 더 살 수 있어요!',
           visiting: '놀러 왔어요! 꾸미기는 집 주인만 할 수 있어요.', applied: '적용했어요!', size: '집 평수', sizeDone: '집이 넓어졌어요!', moveHint: '바닥을 누르면 그 자리로 옮겨요', turnBack: '뒤로 돌기', putAway: '가방에 넣기' },
  settings: { title: '설정 & 어른 메뉴', profile: '플레이어 바꾸기', profileSub: '플레이어 선택 화면으로 가요', lockTitle: '어른 메뉴 (비밀번호 필요)', open: '열기' },
  common: { none: '아직 아무도 없어요!', loading: '불러오는 중...', close: '닫기', yes: '네', no: '아니요', back: '뒤로', next: '다음', ok: '확인', saved: '저장했어요!' },
  mis: { hidden: '{v} 숨은 알', hiddenDesc: '집 뒤, 풀숲, 구석, 건물 안을 찾아봐요.', found: '{n}/{m}개 찾음', babyDesc: '우는 아기 펫에게 말을 걸고 엄마에게 데려다줘요.', babyReward: '보상: 알 + 간식',
         ninja: '닌자 흔적', ninjaDesc: '한 마을에서 그림자 발자국 3개를 찾으면 그 마을 닌자 알!', mapDesc: '마을마다 하루 한 조각씩 숨어 있어요. 다 모으면 X를 파요!', mapReward: '보상: 희귀 이상 알',
         delivery: '배달', deliveryGo: '그 마을 트레이너에게 말을 걸어요.', deliveryReward: '보상: 별가루 + 간식', deliveryStart: '마을의 우체부에게 말을 걸어요.',
         photoDesc: '팀에 넣고 놀이터에서 사진을 찍어요.', photoReward: '보상: 별가루 30 + 도장', rainbow: '무지개', rainbowDesc: '비 온 뒤에 무지개 끝까지 가 봐요!', rainbowReward: '보상: 알 (가끔 반짝이)',
         coopDesc: '같이 놀기로 미션을 끝내거나 아빠에게 별을 받아요.', coopReward: '별 5개 → 큰 알!', req: '{v} 펫 {n}마리 함께', xWaiting: 'X 표시가 기다리고 있단다!', look: '살펴보기', mommy: '엄마?' },
  ui: { search: '이름이나 번호 검색...', notMetToast: '#{id} — 아직 못 만났어요! {v}에서 찾아봐요.', tabPets: '🐾 펫', tabEggs: '🥚 알 ({n})', tabSnacks: '🍪 간식', tabFurn: '🛋️ 가구', tabAcc: '🎀 소품',
        walkTogether: '데리고 다니기', eggName: '{v} 알', eggKinds: { ninja: '닌자', rainbow: '무지개', treasure: '보물', celestial: '천상' },
        houseHint: '내 집에 들어가서 🛋️ 가구 배치를 누르면 놓을 수 있어요.', shopAcc: '🎀 펫 소품', shopFurn: '🛋️ 가구', have: '가진 것 ×{n}',
        special: { hat: '특별 모자 {n}', face: '특별 안경 {n}', neck: '특별 목도리 {n}' }, hat: '🎩 모자', face: '👓 얼굴', neck: '🧣 목',
        design: '디자인 {n}', styleHint: '집 색과 효과는 중앙 광장의 집에 보여요.', tapPet: '👆 펫을 눌러요!', music: '🎵 음악', sound: '🔊 효과음',
        dreamEx: '예: 무지개 날개', dreamName: '이름', dreamDefault: '꿈둥이', furniture: ['의자', '테이블', '화분', '책장', '침대', '스탠드', '쿠션'], furnFile: '가구 {n}' },
  pp: {
    cloud: '온라인 (모든 기기에서 같은 진행)', testCoop: '협동 미션 테스트', testCoopInfo: '처음 화면에서 "같이 놀기"로 들어오세요. 키보드에서 서아 = WASD + E, 서빈 = 방향키 + Enter라서 아빠 혼자서도 둘을 같이 움직일 수 있어요. 아이패드는 화면 왼쪽 절반·오른쪽 절반을 각각 써요.', testBigEgg: '큰 알 지금 여기 떨어뜨리기', testDream: '상상의 알 바로 열어보기', testNeedTwo: '지금은 혼자 하기 중이에요. 처음 화면에서 "같이 놀기"로 들어와야 둘이 밀 수 있어요!', resetAll: '처음부터 다시 시작 (모두 초기화)', resetAllQ: '서아·서빈·게스트의 진행을 모두 지우고 처음부터 시작할까요?', resetAllDone: '모두 초기화했어요. 새 모험을 시작해요!', resetAllInfo: '펫·알·별가루·집·가족 별이 모두 지워져요. 아빠 비밀번호·소리·언어 설정은 그대로예요.', to: '받는 사람:', dropBig: '🥚 지금 큰 알 떨어뜨리기', facing: '🧭 3D 방향 (모델이 옆을 보면)', petTurn: '🐾 펫 +90° (지금 {n}°)', charTurn: '🧒 캐릭터 +90° (지금 {n}°)',
        files: '📦 파일', filesInfo: '펫 3D: {a}/200 · 그림: {b}/200 · 저장: {c}', on: '집 PC', off: '이 기기에만', language: '🌐 게임 언어', langChanged: '언어를 바꿨어요!',
        resetChar: '캐릭터 다시 고르기', resetCharDone: '{name}가 다음에 시작할 때 캐릭터를 다시 골라요.',
        layout: '🗺️ 마을 배치', layoutInfo: '마을을 고르세요. 그림 위에서 집·나무·물가 점을 끌어 옮기고, 저장한 뒤 가 보세요.', edited: '수정됨' },
  chest: { open: '보물상자 열기', got: '{what}을(를) 찾았어요!' },
  res: { stars: '가족 별: 서아·서빈이 미션을 함께하면 모여요. 5개 모으면 큰 알이 나와요!', dust: '별가루: 상점에서 액세서리·가구·집 꾸미기를 살 때 써요.', dex: '도감에 모은 펫 수 (200마리 중)', dustN: '별가루 {n}개' },
  bond: {
    title: '친밀도 혜택', gift: '{pet}이(가) {what}을(를) 주워 왔어요!', nick: '별명', nickPh: '별명을 지어 주세요', save: '저장', saved: '별명을 지었어요!',
    aura: '단짝 오라', on: '켜기', off: '끄기',
    tiers: ['첫 재주 + 신나서 깡충', '별명 짓기 + 같이 걸으면 12% 빨라짐', '보물 레이더 ❗ + 반짝 발자국', '산책 선물 + 사진 하트 포즈 (+20 ⭐)', '단짝 완성! 오라 + 왕관'],
    up: '{pet}이(가) 더 좋아해요! 새 혜택: {perk}', bestie: '👑 {pet}와(과) 단짝이 되었어요!', bestieGift: '선물: {v} 알, ⭐ 50, 단짝 리본!',
  },
  pickChar: '{name}, 내 캐릭터를 골라요!', pickTaken: '선택됨', back: '뒤로',
  ed: {
    save: '💾 저장', visit: '🚶 가 보기', reset: '↩️ 기본값', copy: '📋 코드 복사', add: '눌러서 추가:', addNone: '— 옮기기만 —', eggSpot: '알 자리',
    del: '🗑️ 지우기', plaza: '광장 크기', show: '물·길·다리 선', hint: '점을 끌어 옮기세요. "눌러서 추가"에서 고르고 빈 곳을 누르면 추가돼요.',
    saved: '저장했어요! 마을에 가서 확인해 보세요.', saveFirst: '먼저 저장하고 가 보세요.', resetAsk: '기본 배치로 되돌릴까요?', resetDone: '기본값으로 돌렸어요.',
    copied: '복사·다운로드했어요! Claude에게 보내면 기본값으로 넣어 드려요.', cantDel: '나무·알·다리·모서리 점을 골라야 지울 수 있어요.', unsaved: '저장하지 않고 닫을까요?', custom: '수정됨',
  },
};

function deepMerge(base, over) {
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(over || {})) out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] ? deepMerge(base[k], v) : v;
  return out;
}
export const S = {};
export let LANG = 'en';
export function setLang(l) {
  LANG = l === 'ko' ? 'ko' : 'en';
  const src = LANG === 'ko' ? deepMerge(EN, KO) : EN;
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, JSON.parse(JSON.stringify(src)));
}
setLang('en');

export function t(str, vars = {}) {
  return String(str).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
}
