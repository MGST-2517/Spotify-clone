/**
 * seed.js  — Run once: node server/seed.js
 * Creates demo users, songs, playlists, likes, follows, history
 */
const path   = require('path');
const fs     = require('fs');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

// Copy assets
const SRC_ASSETS = path.join(__dirname, '../../../Spotify-clone/assets');
const SRC_AUDIO  = path.join(__dirname, '../../../Spotify-clone/audio');
const DST_COVERS = path.join(__dirname, '../public/covers');
const DST_AUDIO  = path.join(__dirname, '../public/audio');

function cp(src, dst) {
  if (fs.existsSync(src)) {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

cp(path.join(SRC_AUDIO, 'Leja.mp3'),              path.join(DST_AUDIO,  'leja.mp3'));
cp(path.join(SRC_ASSETS, 'leja song.jpg'),         path.join(DST_COVERS, 'leja.jpg'));
cp(path.join(SRC_ASSETS, 'card1img (1).jpeg'),     path.join(DST_COVERS, 'card1.jpeg'));
cp(path.join(SRC_ASSETS, 'card2img.jpeg'),          path.join(DST_COVERS, 'card2.jpeg'));
cp(path.join(SRC_ASSETS, 'card3img.jpeg'),          path.join(DST_COVERS, 'card3.jpeg'));
cp(path.join(SRC_ASSETS, 'card5img.jpeg'),          path.join(DST_COVERS, 'card5.jpeg'));
cp(path.join(SRC_ASSETS, 'card6img.jpeg'),          path.join(DST_COVERS, 'card6.jpeg'));
cp(path.join(SRC_ASSETS, 'preet-re.jpg'),           path.join(DST_COVERS, 'preet-re.jpg'));
cp(path.join(SRC_ASSETS, 'laila-majnu.png'),        path.join(DST_COVERS, 'laila-majnu.png'));
cp(path.join(SRC_ASSETS, 'paaro.jpg'),              path.join(DST_COVERS, 'paaro.jpg'));
cp(path.join(SRC_ASSETS, 'kabhi-kabhi.jpg'),        path.join(DST_COVERS, 'kabhi-kabhi.jpg'));
cp(path.join(SRC_ASSETS, 'ishq-hai.jpg'),           path.join(DST_COVERS, 'ishq-hai.jpg'));
cp(path.join(SRC_ASSETS, 'tu-hai-kahan.jpg'),       path.join(DST_COVERS, 'tu-hai-kahan.jpg'));

const {
  getDb, createUser, insertSong, insertPlaylist,
  addSongToPlaylist, likeSong, followUser, addToHistory,
} = require('./db');

const SONGS = [
  { id:'s01', title:'Leja Re',             artist:'Dhvani Bhanushali', album:'Leja Re - Single',       duration:213, cover_url:'/covers/leja.jpg',          audio_url:'/audio/leja.mp3', genre:'Bollywood', plays:9200 },
  { id:'s02', title:'Mahiye Jinna Sohna',  artist:'Darshan Raval',     album:'Mohabbat',                duration:241, cover_url:'/covers/card2.jpeg',        audio_url:'',                genre:'Bollywood', plays:7400 },
  { id:'s03', title:'Preet Re',            artist:'Shankar Ehsaan Loy',album:'Dhadak 2',               duration:228, cover_url:'/covers/preet-re.jpg',      audio_url:'',                genre:'Bollywood', plays:6100 },
  { id:'s04', title:'O Meri Laila',        artist:'Atif Aslam',        album:'Laila Majnu',             duration:256, cover_url:'/covers/laila-majnu.png',   audio_url:'',                genre:'Romantic',  plays:8800 },
  { id:'s05', title:'Paaro',               artist:'Aditya Rikhari',    album:'Paaro - Single',          duration:198, cover_url:'/covers/paaro.jpg',         audio_url:'',                genre:'Indie',     plays:5300 },
  { id:'s06', title:'Kabhi Kabhi',         artist:'AUR',               album:'Aur Sunao',               duration:234, cover_url:'/covers/kabhi-kabhi.jpg',   audio_url:'',                genre:'Indie',     plays:7100 },
  { id:'s07', title:'Mere Paas Tum Raho', artist:'Stebin Ben',        album:'Mere Paas Tum Raho',      duration:219, cover_url:'/covers/card3.jpeg',        audio_url:'',                genre:'Romantic',  plays:6700 },
  { id:'s08', title:'Ishq Hai',            artist:'Various Artists',   album:'Ishq Hai - Single',       duration:205, cover_url:'/covers/ishq-hai.jpg',      audio_url:'',                genre:'Bollywood', plays:4900 },
  { id:'s09', title:'Tu Hai Kahan',        artist:'Various Artists',   album:'Tu Hai Kahan - Single',   duration:222, cover_url:'/covers/tu-hai-kahan.jpg',  audio_url:'',                genre:'Romantic',  plays:5800 },
  { id:'s10', title:'Top 50 Mix',          artist:'Various Artists',   album:'Top 50 - Global',         duration:180, cover_url:'/covers/card1.jpeg',        audio_url:'',                genre:'Charts',    plays:12000 },
  { id:'s11', title:'India Top Hits',      artist:'Various Artists',   album:'Top Songs - India',       duration:195, cover_url:'/covers/card5.jpeg',        audio_url:'',                genre:'Charts',    plays:11000 },
  { id:'s12', title:'India Trending',      artist:'Various Artists',   album:'Trending India',          duration:210, cover_url:'/covers/card6.jpeg',        audio_url:'',                genre:'Charts',    plays:9900 },
];

async function seed() {
  const db = await getDb();
  // clear
  ['play_history','follows','liked_songs','playlist_songs','playlists','songs','users']
    .forEach(t => db.run(`DELETE FROM ${t}`));

  // users
  const pw = await bcrypt.hash('demo1234', 10);
  const users = [
    { id:'u01', username:'demo',   email:'demo@test.com',   password: pw, avatar:'#1DB954' },
    { id:'u02', username:'arjun',  email:'arjun@test.com',  password: pw, avatar:'#509BF5' },
    { id:'u03', username:'priya',  email:'priya@test.com',  password: pw, avatar:'#E91429' },
  ];
  users.forEach(createUser);
  console.log(`✅  ${users.length} users   (all password: demo1234)`);

  // songs
  SONGS.forEach(insertSong);
  console.log(`✅  ${SONGS.length} songs`);

  // playlists
  const pls = [
    { id:'p01', user_id:'u01', name:'Your Favourites',  description:'Best ones',       cover_url:'/covers/leja.jpg',        songs:['s01','s02','s03','s04','s05'] },
    { id:'p02', user_id:'u01', name:'Indie Vibes',       description:'Chill indie',     cover_url:'/covers/paaro.jpg',       songs:['s05','s06'] },
    { id:'p03', user_id:'u02', name:'Featured Charts',   description:'Top 50 trending', cover_url:'/covers/card1.jpeg',      songs:['s10','s11','s12'] },
    { id:'p04', user_id:'u03', name:'Romantic Mix',      description:'Love songs',      cover_url:'/covers/laila-majnu.png', songs:['s04','s07','s09'] },
  ];
  pls.forEach(pl => {
    insertPlaylist(pl);
    pl.songs.forEach(sid => addSongToPlaylist(pl.id, sid));
  });
  console.log(`✅  ${pls.length} playlists`);

  // likes
  [['u01','s01'],['u01','s04'],['u01','s06'],['u02','s10'],['u02','s02'],['u03','s04'],['u03','s07']]
    .forEach(([u,s]) => likeSong(u,s));
  console.log('✅  Liked songs seeded');

  // follows
  [['u01','u02'],['u01','u03'],['u02','u03']]
    .forEach(([a,b]) => followUser(a,b));
  console.log('✅  Follows seeded');

  // history
  [['u02','s10'],['u02','s02'],['u03','s07'],['u03','s04']]
    .forEach(([u,s]) => addToHistory(u,s,uuidv4()));
  console.log('✅  Play history seeded');

  console.log('\n🎵  Seed complete!');
  console.log('   Login with:  demo@test.com / demo1234');
}

seed().catch(console.error);
