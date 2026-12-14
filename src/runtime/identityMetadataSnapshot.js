// Lossless interning of repeated fictional-name provenance. Store the optional
// sculpt beside the strict appearance recipe so the previous reader can still
// open the league using its original portrait decoder.
export const IDENTITY_METADATA_STORAGE='player-naming-metadata-v1';
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const keys=['namingCohort','namingContext'];
function invalid(message){const error=new Error(`Invalid identity metadata encoding: ${message}`);error.reasonCode='SNAPSHOT_IDENTITY_METADATA_INVALID';error.status=400;throw error;}
function packPortraitRecipe(profile){
  if(!Object.hasOwn(profile.appearanceRecipe || {},'sculpt'))return profile;
  const {sculpt,...appearanceRecipe}=profile.appearanceRecipe;
  return {...profile,appearanceRecipe,appearanceSculpt:sculpt};
}
function unpackPortraitRecipe(profile){
  if(!Object.hasOwn(profile,'appearanceSculpt'))return profile;
  const {appearanceSculpt,...rest}=profile;
  const recipe=rest.appearanceRecipe;
  // Keep malformed data intact so the visual identity validator reports its existing error.
  if(!object(recipe)||(Object.hasOwn(recipe,'sculpt')&&recipe.sculpt!==appearanceSculpt))return profile;
  return {...rest,appearanceRecipe:{...recipe,sculpt:appearanceSculpt}};
}
function transform(snapshot,convert,portraitRecipe){
  const players=list=>!Array.isArray(list)?list:list.map(player=>{
    if(!object(player?.profile))return player;
    const profile=portraitRecipe(player.profile);
    if(!object(profile.identity))return profile===player.profile?player:{...player,profile};
    const identity={...profile.identity};
    for(const key of keys)if(Object.hasOwn(identity,key)&&identity[key]!==undefined)identity[key]=convert(identity[key]);
    return{...player,profile:{...profile,identity}};
  });
  const league=snapshot.league;
  return{...snapshot,league:{...league,players:players(league.players),
    ...(Array.isArray(league.retiredPlayers)?{retiredPlayers:players(league.retiredPlayers)}:{}),
    ...(object(league.pendingDraft)&&Array.isArray(league.pendingDraft.available)?{pendingDraft:{...league.pendingDraft,available:players(league.pendingDraft.available)}}:{})}};
}
export function compactSnapshotIdentityMetadata(snapshot){
  if(snapshot.identityMetadataStorage!==undefined)return snapshot;
  const dictionary=[],ids=new Map();
  const packed=transform(snapshot,value=>{
    const signature=JSON.stringify(value);if(signature===undefined)invalid('non-JSON metadata');
    if(!ids.has(signature)){ids.set(signature,dictionary.length);dictionary.push(JSON.parse(signature));}
    return ids.get(signature);
  },packPortraitRecipe);
  return{...packed,identityMetadataStorage:{version:IDENTITY_METADATA_STORAGE,dictionary}};
}
export function expandSnapshotIdentityMetadata(snapshot){
  const storage=snapshot.identityMetadataStorage;if(storage===undefined)return snapshot;
  if(!object(storage)||storage.version!==IDENTITY_METADATA_STORAGE||!Array.isArray(storage.dictionary)
    ||Object.keys(storage).some(key=>!['version','dictionary'].includes(key)))invalid('unsupported dictionary');
  const expanded=transform(snapshot,reference=>{
    if(!Number.isSafeInteger(reference)||reference<0||reference>=storage.dictionary.length)invalid('reference out of range');
    try{return JSON.parse(JSON.stringify(storage.dictionary[reference]));}catch{invalid('non-JSON dictionary entry');}
  },unpackPortraitRecipe);
  delete expanded.identityMetadataStorage;return expanded;
}
