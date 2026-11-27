import type { AssetEntry } from '@/types';

/**
 * Asset inventory mapping original DecorNxT media URLs to local extracted files under public/assets/.
 * Populated from REA network captures (25 initial assets) plus Phase 5 verified recovery
 * of the remaining 161 referenced assets from https://decornxt.com/uploads/ (186/186 local).
 */
export const ASSETS_MANIFEST: readonly AssetEntry[] = [
  {
    "filename": "6a807bb094288.png",
    "kind": "settings",
    "originalUrl": "https://decornxt.com/uploads/settings/6a807bb094288.png",
    "localPath": "/assets/images/settings/6a807bb094288.png",
    "availableLocally": true,
    "bytes": 357008,
    "sha256": "d1e7ad2322ac0e0ab26941cf22a71dd05b5c382aeace49e36d231b50a27ed41d",
    "mediaType": "image/png"
  },
  {
    "filename": "6ac2927584a1e.jpeg",
    "kind": "settings",
    "originalUrl": "https://decornxt.com/uploads/settings/6ac2927584a1e.jpeg",
    "localPath": "/assets/images/settings/6ac2927584a1e.jpeg",
    "availableLocally": true,
    "bytes": 202752,
    "sha256": "61e856aab3f616b5817627ab6d81752625f24fb338afb8c6db076c4b09202216",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6aea295b742db.mp4",
    "kind": "video",
    "originalUrl": "https://decornxt.com/uploads/settings/6aea295b742db.mp4",
    "localPath": "/assets/video/6aea295b742db.mp4",
    "availableLocally": true,
    "bytes": 6644675,
    "sha256": "db9f2430507923219306844842d76796088d3eb9f0695032f4839aecced5da53",
    "mediaType": "video/mp4"
  },
  {
    "filename": "6a80ad977b36a.jpeg",
    "kind": "category",
    "originalUrl": "https://decornxt.com/uploads/categories/6a80ad977b36a.jpeg",
    "localPath": "/assets/images/categories/6a80ad977b36a.jpeg",
    "availableLocally": true,
    "bytes": 19048,
    "sha256": "5a74f1052de6fa82b0618949dc7fdd57e57b19bb67bffec32861c0889c9f33f4",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a874f8190d88.jpg",
    "kind": "category",
    "originalUrl": "https://decornxt.com/uploads/categories/6a874f8190d88.jpg",
    "localPath": "/assets/images/categories/6a874f8190d88.jpg",
    "availableLocally": true,
    "bytes": 101057,
    "sha256": "250dbf9eac1150ca6357baff0a23178bde72ca019cbb8c9870192167d72ee524",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a80ada66d7e6.jpeg",
    "kind": "category",
    "originalUrl": "https://decornxt.com/uploads/categories/6a80ada66d7e6.jpeg",
    "localPath": "/assets/images/categories/6a80ada66d7e6.jpeg",
    "availableLocally": true,
    "bytes": 19437,
    "sha256": "e04eb2aba6a7ebe9581fefe4d5162056c3efcfa701c348e9953416ab11099a62",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a80adb40f4aa.jpeg",
    "kind": "category",
    "originalUrl": "https://decornxt.com/uploads/categories/6a80adb40f4aa.jpeg",
    "localPath": "/assets/images/categories/6a80adb40f4aa.jpeg",
    "availableLocally": true,
    "bytes": 19323,
    "sha256": "38156bed015926dcaf4ac0edc7d115c4f83f0b4de065e361cdc66c90bf15f338",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a9ae243980fa.jpeg",
    "kind": "category",
    "originalUrl": "https://decornxt.com/uploads/categories/6a9ae243980fa.jpeg",
    "localPath": "/assets/images/categories/6a9ae243980fa.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "2ee5916a62bc9ae11b805c718639bf0083a4cd3caf2fc126e6fcc3f5cc9300b5",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a874f75879f6.jpg",
    "kind": "category",
    "originalUrl": "https://decornxt.com/uploads/categories/6a874f75879f6.jpg",
    "localPath": "/assets/images/categories/6a874f75879f6.jpg",
    "availableLocally": true,
    "bytes": 100435,
    "sha256": "c5ec1cb5d7167e2ce93568aea667d33910d925e4e6f3858fa22398d81df3ac77",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a9ae25ea0458.jpeg",
    "kind": "category",
    "originalUrl": "https://decornxt.com/uploads/categories/6a9ae25ea0458.jpeg",
    "localPath": "/assets/images/categories/6a9ae25ea0458.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "b1b054e3a4cc3de19e4d3c166dcdda94963d1f2022f6082deacaed5537f9b78f",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a89010ab7d9c.jpg",
    "kind": "category",
    "originalUrl": "https://decornxt.com/uploads/categories/6a89010ab7d9c.jpg",
    "localPath": "/assets/images/categories/6a89010ab7d9c.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "9edc40d172a868ae445cf2063860c8e4f27a0eb2de3b12aeac64f8a9f7b22597",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a9ae2760e147.jpeg",
    "kind": "category",
    "originalUrl": "https://decornxt.com/uploads/categories/6a9ae2760e147.jpeg",
    "localPath": "/assets/images/categories/6a9ae2760e147.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "1dc7b0482f13071d8d3f1e2b1054a8338750979465089b0403277d9419babb29",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a84ac3286572.jpg",
    "kind": "category",
    "originalUrl": "https://decornxt.com/uploads/categories/6a84ac3286572.jpg",
    "localPath": "/assets/images/categories/6a84ac3286572.jpg",
    "availableLocally": true,
    "bytes": 49175,
    "sha256": "19804695bd217d49cfaedd05303d49217e0e2861bb27a49ff7f372a03c9c69e1",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a80add4917f6.jpeg",
    "kind": "category",
    "originalUrl": "https://decornxt.com/uploads/categories/6a80add4917f6.jpeg",
    "localPath": "/assets/images/categories/6a80add4917f6.jpeg",
    "availableLocally": true,
    "bytes": 19343,
    "sha256": "2c7ad7fd45eabf053a28436903d51d67a354c85059c4f420846069b64a9ee943",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8900f639445.jpg",
    "kind": "category",
    "originalUrl": "https://decornxt.com/uploads/categories/6a8900f639445.jpg",
    "localPath": "/assets/images/categories/6a8900f639445.jpg",
    "availableLocally": true,
    "bytes": 49152,
    "sha256": "df3c3a36653b5c9a270e04ffe5ec58d7a34474135fddad2330e8e80c2c04f98e",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a874f447a3a9.jpg",
    "kind": "category",
    "originalUrl": "https://decornxt.com/uploads/categories/6a874f447a3a9.jpg",
    "localPath": "/assets/images/categories/6a874f447a3a9.jpg",
    "availableLocally": true,
    "bytes": 100994,
    "sha256": "0fca36ca81b890f9a3138fed0e83cd0d075ebb97fbce6708f269463c4a4de56c",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a874f377a09d.jpg",
    "kind": "category",
    "originalUrl": "https://decornxt.com/uploads/categories/6a874f377a09d.jpg",
    "localPath": "/assets/images/categories/6a874f377a09d.jpg",
    "availableLocally": true,
    "bytes": 101144,
    "sha256": "3a248595882f8e1aaaa9eed9ab6e6f9a7f4efe8eff9292289365ced3d57ad831",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8895c529076.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8895c529076.jpeg",
    "localPath": "/assets/images/products/6a8895c529076.jpeg",
    "availableLocally": true,
    "bytes": 19713,
    "sha256": "04492d53993cf9df13ddf5c6899af2d4d4848b9b00ce99f1967cda8f9482b01b",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c3658dc56d.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c3658dc56d.jpg",
    "localPath": "/assets/images/products/6a8c3658dc56d.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "730228ca7f54f65943dca097941c43fd92b3e7b03e9d1947eb04c9f998f29269",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ab1735b11120.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ab1735b11120.jpeg",
    "localPath": "/assets/images/products/6ab1735b11120.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "77d0647e401d538948b4b1edbe71ccc0f04ccf50b14cad38c2e94c2032ce1740",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88822543afd.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88822543afd.jpeg",
    "localPath": "/assets/images/products/6a88822543afd.jpeg",
    "availableLocally": true,
    "bytes": 20398,
    "sha256": "77f5feda57e4aaf097245765e891d55f16651a8e5c77c289838bfefcec920ec8",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a80aac2e079f.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a80aac2e079f.jpeg",
    "localPath": "/assets/images/products/6a80aac2e079f.jpeg",
    "availableLocally": true,
    "bytes": 19878,
    "sha256": "4d12d4d33b262fe1748318b78c1475d5ec17cae378c8384f082377a29723eb94",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c373d4eca2.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c373d4eca2.jpg",
    "localPath": "/assets/images/products/6a8c373d4eca2.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "3cef0e041104f93ece75a80b5a63b15180e9d11a0994ad4f70a2cea99f6a3caf",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888ca394c61.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888ca394c61.jpeg",
    "localPath": "/assets/images/products/6a888ca394c61.jpeg",
    "availableLocally": true,
    "bytes": 18898,
    "sha256": "df22d9f6c58808c10fce37b9e514afba3b1eef5217314677f748b655f81756f9",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88931eef2ff.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88931eef2ff.jpeg",
    "localPath": "/assets/images/products/6a88931eef2ff.jpeg",
    "availableLocally": true,
    "bytes": 19624,
    "sha256": "fc4f76e4654e9db77ebbe1da29c291018b61bc8b6bc80c84c591136dd5c6f87b",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8833f030229.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8833f030229.jpg",
    "localPath": "/assets/images/products/6a8833f030229.jpg",
    "availableLocally": true,
    "bytes": 101200,
    "sha256": "7dc98e9075cfb64820ffcbeab9e6f7103d592deb4669ced06ae0d16f1b58785e",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a81fea69e446.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a81fea69e446.jpeg",
    "localPath": "/assets/images/products/6a81fea69e446.jpeg",
    "availableLocally": true,
    "bytes": 20246,
    "sha256": "6ae54e12f68ba7ac2ef971e358040e907140b3e84f64181babdbeece38eba655",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888bbd0c56f.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888bbd0c56f.jpeg",
    "localPath": "/assets/images/products/6a888bbd0c56f.jpeg",
    "availableLocally": true,
    "bytes": 18953,
    "sha256": "17273a99e39fac0f52dcd5cad38fc58c8ebe524f8fe7935f8902cda0a898f82b",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a889075c8f12.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a889075c8f12.jpeg",
    "localPath": "/assets/images/products/6a889075c8f12.jpeg",
    "availableLocally": true,
    "bytes": 18916,
    "sha256": "2f747e39a96bed43d51925c2202c10cf110fb3bfc7694faaa45e38fba2325879",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a81fee6eacfb.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a81fee6eacfb.jpeg",
    "localPath": "/assets/images/products/6a81fee6eacfb.jpeg",
    "availableLocally": true,
    "bytes": 19346,
    "sha256": "c6a03ef657329f2b5c03f14c4266cf122878c4bd921f34a643df1c30ae935aa7",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae9ea7d6dab6.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae9ea7d6dab6.jpeg",
    "localPath": "/assets/images/products/6ae9ea7d6dab6.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "033f8a38a7e7b9e05b62b743ceeefc8656e7f6359ea7db61c5a507bd903f38a4",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a81fe78285e6.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a81fe78285e6.jpeg",
    "localPath": "/assets/images/products/6a81fe78285e6.jpeg",
    "availableLocally": true,
    "bytes": 20407,
    "sha256": "a73fb3942ce98eaf99433841aca3884929523b2dd1d84aa9a4f5b6628c3a48f7",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88913658fab.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88913658fab.jpeg",
    "localPath": "/assets/images/products/6a88913658fab.jpeg",
    "availableLocally": true,
    "bytes": 19510,
    "sha256": "6cf7a280385279e573b7e8f343c416649d51c561393fcc7b29d3e2959bc4d896",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8893f19ec66.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8893f19ec66.jpeg",
    "localPath": "/assets/images/products/6a8893f19ec66.jpeg",
    "availableLocally": true,
    "bytes": 20249,
    "sha256": "6d14a8af0903308277549eeab8286c962316c4432516642efac080a5b4ca1e65",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae34594d5e4f.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae34594d5e4f.jpeg",
    "localPath": "/assets/images/products/6ae34594d5e4f.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "41fa7f1ca18438818a1ba4331210e9b01172d80fbf9e78ef928da877f8acd8e1",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88ffda2274a.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88ffda2274a.jpeg",
    "localPath": "/assets/images/products/6a88ffda2274a.jpeg",
    "availableLocally": true,
    "bytes": 19254,
    "sha256": "3b122a1b89d11a26a128cd4eccbcf8cfd7dc270c0709098f32b89a2f0d273243",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88207b93d87.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88207b93d87.jpg",
    "localPath": "/assets/images/products/6a88207b93d87.jpg",
    "availableLocally": true,
    "bytes": 101108,
    "sha256": "dde766738eab36f3128d10daa57db76768be4d032215d610f01b4179fdd3a42d",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888d3a44bf0.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888d3a44bf0.jpeg",
    "localPath": "/assets/images/products/6a888d3a44bf0.jpeg",
    "availableLocally": true,
    "bytes": 20133,
    "sha256": "9836664a79637e935f4e78fe8e2e8c2ea38fce72913ada14428a00a32832bc20",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c3e238dd12.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c3e238dd12.jpg",
    "localPath": "/assets/images/products/6a8c3e238dd12.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "febda68b9965ca7ecc6c6722f13ecad94d1c06806da89a0f7445d4c5fc6df447",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88956b4e831.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88956b4e831.jpeg",
    "localPath": "/assets/images/products/6a88956b4e831.jpeg",
    "availableLocally": true,
    "bytes": 20036,
    "sha256": "5b8d31454a7ad228086cc332ce1e0da5f9743dd320800bf16ce73d9bed1a3cde",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888bde95873.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888bde95873.jpeg",
    "localPath": "/assets/images/products/6a888bde95873.jpeg",
    "availableLocally": true,
    "bytes": 18953,
    "sha256": "6884992695e7b108919b43cbfd1c447130b4455da482295c817929728eb2a50d",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c96fd33609.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c96fd33609.jpeg",
    "localPath": "/assets/images/products/6a8c96fd33609.jpeg",
    "availableLocally": true,
    "bytes": 19576,
    "sha256": "43a7ed5d2cec837e8a0ca08df3e6ec41789efe8a6349ce3daf6eb30d5af200a9",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae9d4fb3cfd5.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae9d4fb3cfd5.jpeg",
    "localPath": "/assets/images/products/6ae9d4fb3cfd5.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "60147557042406d52f053826fa24087089ebcc66b3adab8d8e2f02a6365a1325",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c240f0c46b.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c240f0c46b.jpg",
    "localPath": "/assets/images/products/6a8c240f0c46b.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "804e41820d84d904714533b15ab23144486976493dc584c519d2065fff060f83",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a9ad15255b69.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a9ad15255b69.jpeg",
    "localPath": "/assets/images/products/6a9ad15255b69.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "c27fe838845d6320090f5390ff806e2783d5730dda8a5e70b49657bc8823633d",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c37ee5cef2.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c37ee5cef2.jpg",
    "localPath": "/assets/images/products/6a8c37ee5cef2.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "037a750706d8563441568bc1531bc4ef8f4509e7555eddf739f3e46f742fd58b",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888fb9449a3.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888fb9449a3.jpeg",
    "localPath": "/assets/images/products/6a888fb9449a3.jpeg",
    "availableLocally": true,
    "bytes": 19121,
    "sha256": "8dea9f186cbd8be3b9ca9e583cd7926aea0ae92cc91163ab1a784021a8de70ee",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8893d2d0df3.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8893d2d0df3.jpeg",
    "localPath": "/assets/images/products/6a8893d2d0df3.jpeg",
    "availableLocally": true,
    "bytes": 19567,
    "sha256": "f9d1806fe61a71b9c46985cde55f5eb7c4ef3ec0bfb41107c07e4fd17b4978d5",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c3e8559ee7.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c3e8559ee7.jpg",
    "localPath": "/assets/images/products/6a8c3e8559ee7.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "800c107e243b3360f52acd2afa103f002d2b606097db1faf321d372ddb92e2e3",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888dd7ded0c.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888dd7ded0c.jpeg",
    "localPath": "/assets/images/products/6a888dd7ded0c.jpeg",
    "availableLocally": true,
    "bytes": 19673,
    "sha256": "a3787f13436530f1a1ee5be380d1dc644b19fee3d52c8937bfea7ba92450e68b",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888f94aefed.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888f94aefed.jpeg",
    "localPath": "/assets/images/products/6a888f94aefed.jpeg",
    "availableLocally": true,
    "bytes": 19688,
    "sha256": "41142fa8e806d7d0a28d64758134210e0435bac2e8086e7ff6621b056a57e110",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8891a5a6e44.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8891a5a6e44.jpeg",
    "localPath": "/assets/images/products/6a8891a5a6e44.jpeg",
    "availableLocally": true,
    "bytes": 20178,
    "sha256": "69bef370629e56f2ed3e01a9e5ce1fcd7686886d8c7c0a09bb94520968d5330e",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8894badb54d.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8894badb54d.jpeg",
    "localPath": "/assets/images/products/6a8894badb54d.jpeg",
    "availableLocally": true,
    "bytes": 18931,
    "sha256": "98936946819205ed8249dc9281affc9fb6335b2269d4e86a6b54f394f0eccd11",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a874d5f7f030.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a874d5f7f030.jpg",
    "localPath": "/assets/images/products/6a874d5f7f030.jpg",
    "availableLocally": true,
    "bytes": 100552,
    "sha256": "0d350f805b8b41e730dd6226d214012590fa8838c2b7772f432ef3a95b1a365b",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a86003c3de4c.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a86003c3de4c.jpg",
    "localPath": "/assets/images/products/6a86003c3de4c.jpg",
    "availableLocally": true,
    "bytes": 50416,
    "sha256": "a102c89994ace5e7e37e744d1544d21934760e17b558bc6c322c5441af6aa2b0",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88fe902824d.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88fe902824d.jpeg",
    "localPath": "/assets/images/products/6a88fe902824d.jpeg",
    "availableLocally": true,
    "bytes": 20271,
    "sha256": "e680409be704959a8faaa9ba3813c4db7f8d35a3fbd51e8d92805d2d31249b17",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8b07b9b4faa.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8b07b9b4faa.jpg",
    "localPath": "/assets/images/products/6a8b07b9b4faa.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "c95e82ae6f623ef5e8f1aba77779ec22faaba0e08317dc0d2fa69fcb68bfd0e7",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888fe14d3f7.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888fe14d3f7.jpeg",
    "localPath": "/assets/images/products/6a888fe14d3f7.jpeg",
    "availableLocally": true,
    "bytes": 20286,
    "sha256": "5e61bf13f468ff25c7f6fbedf24866700a4bb0084563a4a560e773248fa7d062",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a91899dc0e4e.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a91899dc0e4e.jpeg",
    "localPath": "/assets/images/products/6a91899dc0e4e.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "2f1a5b5a773b72db43738417fe8f3e1d91193fe077276b61e8810613d8a445f3",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8afad7af7d2.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8afad7af7d2.jpg",
    "localPath": "/assets/images/products/6a8afad7af7d2.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "a52767e53d3bfa0f319452c5bdf7bc3b530579cd29e02260d3c05914f178c270",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88ff6fd3768.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88ff6fd3768.jpeg",
    "localPath": "/assets/images/products/6a88ff6fd3768.jpeg",
    "availableLocally": true,
    "bytes": 18939,
    "sha256": "ecda88d0027d28871f0e3e56a94f754c1f37a6299a2f78ffb0ef8aac933cc3e0",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a86625f4b5d2.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a86625f4b5d2.jpg",
    "localPath": "/assets/images/products/6a86625f4b5d2.jpg",
    "availableLocally": true,
    "bytes": 49421,
    "sha256": "ff0b48bc3520a7a93a5eab56437b7f6862a3ae41d1f307acef8273c415b4fdef",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8b081753024.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8b081753024.jpg",
    "localPath": "/assets/images/products/6a8b081753024.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "22133071d84eb6c880b8b7e0f5243de6e85b9376e986b2af089d48903b3c4cc6",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a81fe58aa371.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a81fe58aa371.jpeg",
    "localPath": "/assets/images/products/6a81fe58aa371.jpeg",
    "availableLocally": true,
    "bytes": 19210,
    "sha256": "6f2b2db0c4c536e189aeb5e7571c4ef630892341056dcdeecdcf5bbdfff28d76",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae351bb36c42.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae351bb36c42.jpeg",
    "localPath": "/assets/images/products/6ae351bb36c42.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "7c48eff67ab5c54cacdfbec8351320bfb9eb8f1dcf7d3bc0bfbe2cfe1014d567",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8881a471c6c.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8881a471c6c.jpeg",
    "localPath": "/assets/images/products/6a8881a471c6c.jpeg",
    "availableLocally": true,
    "bytes": 18667,
    "sha256": "baee63f97e9bf6e535ba631b8439a6f9a81d3b7c80386b02bb582e1ae0916d5b",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888c2d4825d.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888c2d4825d.jpeg",
    "localPath": "/assets/images/products/6a888c2d4825d.jpeg",
    "availableLocally": true,
    "bytes": 19547,
    "sha256": "30f5c3c2045d08bd58aacd174d2ba483b2ae6d205350235d81c76b105a068046",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8890e9a7f22.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8890e9a7f22.jpeg",
    "localPath": "/assets/images/products/6a8890e9a7f22.jpeg",
    "availableLocally": true,
    "bytes": 19825,
    "sha256": "735ff04b16122c0238501d14072f8352c5b9f2ec5f6859a3ef68e696d79a1390",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a889435e777f.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a889435e777f.jpeg",
    "localPath": "/assets/images/products/6a889435e777f.jpeg",
    "availableLocally": true,
    "bytes": 19302,
    "sha256": "6119cf3037da32c0b5c2c62da284ce8656dd218cd3189b443d56ea9c3e9f7392",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a81c17492fd9.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a81c17492fd9.jpeg",
    "localPath": "/assets/images/products/6a81c17492fd9.jpeg",
    "availableLocally": true,
    "bytes": 18448,
    "sha256": "da19fe4bcef819321211f4cd7712f51626f79c5d02d76213215276530b9f3b30",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a80ad69c2208.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a80ad69c2208.jpeg",
    "localPath": "/assets/images/products/6a80ad69c2208.jpeg",
    "availableLocally": true,
    "bytes": 19306,
    "sha256": "5569532e86fe6247200fd8932d8daeb2ecfeef8eefd82bd5e553269536b11d6e",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a81c47c467ac.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a81c47c467ac.jpeg",
    "localPath": "/assets/images/products/6a81c47c467ac.jpeg",
    "availableLocally": true,
    "bytes": 19260,
    "sha256": "dd639799892e3a5f5c71260b70d178c57f1d288cc65d91d824d62dc9d0fe7497",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c4002967cd.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c4002967cd.jpg",
    "localPath": "/assets/images/products/6a8c4002967cd.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "0034279660be370829c18526e83b133804b84e22c51e2931714b9b8591bb6561",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8881e10acc4.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8881e10acc4.jpeg",
    "localPath": "/assets/images/products/6a8881e10acc4.jpeg",
    "availableLocally": true,
    "bytes": 19762,
    "sha256": "efb4dffb7bfdeb08a672f2b9c85565c7849bbd4045b8d77dda1541bc4b45d825",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888b2f35111.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888b2f35111.jpeg",
    "localPath": "/assets/images/products/6a888b2f35111.jpeg",
    "availableLocally": true,
    "bytes": 20014,
    "sha256": "bfd6075e5ed75ad233d4424e3ae491477c4c823fe6e5b81663cc46ffc3330388",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a866357d32d0.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a866357d32d0.jpg",
    "localPath": "/assets/images/products/6a866357d32d0.jpg",
    "availableLocally": true,
    "bytes": 49856,
    "sha256": "a3bf15da238faba130e5d454cf8aebe30128e396bca1ba348e610cd0d4a3ae98",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae9eb4c742d4.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae9eb4c742d4.jpeg",
    "localPath": "/assets/images/products/6ae9eb4c742d4.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "d5dd8c5ebbee8d1d9232af07f38733597caab42c604300b5991043c503af3083",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888aec7757a.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888aec7757a.jpeg",
    "localPath": "/assets/images/products/6a888aec7757a.jpeg",
    "availableLocally": true,
    "bytes": 20065,
    "sha256": "3aa01aae3987cb532c7b0af0327eb85b36b638d536059c71fa634f928a69f7ab",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888abb394d1.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888abb394d1.jpeg",
    "localPath": "/assets/images/products/6a888abb394d1.jpeg",
    "availableLocally": true,
    "bytes": 20127,
    "sha256": "b4e67ea752bab0635253d5a269f228e323247dc2a9ea4f85f705af82a0a11685",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88fef873f72.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88fef873f72.jpeg",
    "localPath": "/assets/images/products/6a88fef873f72.jpeg",
    "availableLocally": true,
    "bytes": 19792,
    "sha256": "af5f1f69271931dcc91f87a09d2368d6095dd3cdf863a6e1be61ef55b5c375a6",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888d690bf23.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888d690bf23.jpeg",
    "localPath": "/assets/images/products/6a888d690bf23.jpeg",
    "availableLocally": true,
    "bytes": 18546,
    "sha256": "ae1867d257f724afad7db2609a51ef10a8f22fd2370ed41a3929bc115ae02b93",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a85a33c7ec16.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a85a33c7ec16.jpg",
    "localPath": "/assets/images/products/6a85a33c7ec16.jpg",
    "availableLocally": true,
    "bytes": 49333,
    "sha256": "6c739a8f235bfe12c7a5b0684a778bc5bf9da439b448699a71232d5907477fe9",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8894503c15b.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8894503c15b.jpeg",
    "localPath": "/assets/images/products/6a8894503c15b.jpeg",
    "availableLocally": true,
    "bytes": 19448,
    "sha256": "0f33edec7dd857eea0d2fcf9ba5179ce944779caa6578e91e2b1ea328ac1539e",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a87238f6e141.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a87238f6e141.jpg",
    "localPath": "/assets/images/products/6a87238f6e141.jpg",
    "availableLocally": true,
    "bytes": 101125,
    "sha256": "63ebc9275f3fa24ff5f3fdbc7f75fa5f70614c7e5ae50e321a83c5abcd1c62d9",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a889517ec34c.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a889517ec34c.jpeg",
    "localPath": "/assets/images/products/6a889517ec34c.jpeg",
    "availableLocally": true,
    "bytes": 18766,
    "sha256": "312c37c5485e2d56afa8752bf7efb762c73f35a908542bd185375d24122cd90f",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8726223ab10.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8726223ab10.jpg",
    "localPath": "/assets/images/products/6a8726223ab10.jpg",
    "availableLocally": true,
    "bytes": 100395,
    "sha256": "b213a58ed4fc568ec60c49c49d478a9912ec2229a498c5488a6a29cd2f57a135",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88947f859ec.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88947f859ec.jpeg",
    "localPath": "/assets/images/products/6a88947f859ec.jpeg",
    "availableLocally": true,
    "bytes": 19914,
    "sha256": "9eff98dad9f47d111e96dabe1a8a5e47918328bdac9239e9dfdafaf13ec6a793",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888eac47a63.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888eac47a63.jpeg",
    "localPath": "/assets/images/products/6a888eac47a63.jpeg",
    "availableLocally": true,
    "bytes": 20273,
    "sha256": "9ecdc3340216eead2dee9e65564ac6af3f0c859a9324f551d5aa59c9d659154d",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888dfbc1e2b.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888dfbc1e2b.jpeg",
    "localPath": "/assets/images/products/6a888dfbc1e2b.jpeg",
    "availableLocally": true,
    "bytes": 19756,
    "sha256": "69ada081d65da916ae86a16088e9934ffdded293daa2e6773e0c42c461d24fee",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888e8e637eb.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888e8e637eb.jpeg",
    "localPath": "/assets/images/products/6a888e8e637eb.jpeg",
    "availableLocally": true,
    "bytes": 18451,
    "sha256": "43c0d8f81ec37fc9cc16228cf98c3d25290cbbb0fdb55b0cf45b62bb977b417f",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae34cb9de1d1.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae34cb9de1d1.jpeg",
    "localPath": "/assets/images/products/6ae34cb9de1d1.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "258f6fb735d92f5c5dba4e1d17c4aaacea3d1bf207704621861dbdc7c22b2729",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae9d6a36b822.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae9d6a36b822.jpeg",
    "localPath": "/assets/images/products/6ae9d6a36b822.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "edb8373911d93d58fa030539898b62eadae0fb85066fee8bf23dd4b2edaa3676",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8894158baa9.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8894158baa9.jpeg",
    "localPath": "/assets/images/products/6a8894158baa9.jpeg",
    "availableLocally": true,
    "bytes": 18921,
    "sha256": "42d827202c8281443c9b6dfffe78fffa14ae7f0a841c88c837c7035b9076fc83",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae3477432ce3.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae3477432ce3.jpeg",
    "localPath": "/assets/images/products/6ae3477432ce3.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "2201e7a03e00b26211d9d3335e2309d226927b28f4a9ae385e1edce75dac3339",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888b0f0f16c.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888b0f0f16c.jpeg",
    "localPath": "/assets/images/products/6a888b0f0f16c.jpeg",
    "availableLocally": true,
    "bytes": 18574,
    "sha256": "6adbce65e7c6f045c6d8f7572352b09bdab4a150e5c30640176a582f43b40d93",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a85b2c69cd93.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a85b2c69cd93.jpg",
    "localPath": "/assets/images/products/6a85b2c69cd93.jpg",
    "availableLocally": true,
    "bytes": 101269,
    "sha256": "fcfb958c7367d2ebbff25a58aa5296c0f4a0735092730f1e2068e076328e4077",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8893b1ed621.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8893b1ed621.jpeg",
    "localPath": "/assets/images/products/6a8893b1ed621.jpeg",
    "availableLocally": true,
    "bytes": 18827,
    "sha256": "4ae1c01bd7fcafe1da022171095de8af272c28aefe88a5051c2cfee0e2b3d3ac",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888d0c03486.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888d0c03486.jpeg",
    "localPath": "/assets/images/products/6a888d0c03486.jpeg",
    "availableLocally": true,
    "bytes": 20041,
    "sha256": "26f995cd0a962220073ccfa90a210eb68a855e23584b59c48895ee0612e6b9de",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ab16f8640a73.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ab16f8640a73.jpeg",
    "localPath": "/assets/images/products/6ab16f8640a73.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "d9ff641eed313b41242ae5cf6e00549e47d24310af2d4a791b0c424a0d48483f",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae8a3b41c6c1.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae8a3b41c6c1.jpg",
    "localPath": "/assets/images/products/6ae8a3b41c6c1.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "20529145d0a6515f0f35e965849889d48cd6eed22b67451cce6b8e5f3155a719",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c3ee32fade.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c3ee32fade.jpg",
    "localPath": "/assets/images/products/6a8c3ee32fade.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "4242240e6d4841d8d8ed327ac90a5247d74b3e937d64efe325e63bcbbc9de409",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8892834bb87.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8892834bb87.jpeg",
    "localPath": "/assets/images/products/6a8892834bb87.jpeg",
    "availableLocally": true,
    "bytes": 19973,
    "sha256": "1708bffeec2d76f9fa73c54a63a24626b74edfdbcd45462c313488266f363b69",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a871eb276f4d.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a871eb276f4d.jpg",
    "localPath": "/assets/images/products/6a871eb276f4d.jpg",
    "availableLocally": true,
    "bytes": 101268,
    "sha256": "a6bd63b67f3b1b306f00d2061a7a132f4b6562de32f93e6eeaca1b5a4f799ae6",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae97ee51300f.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae97ee51300f.jpg",
    "localPath": "/assets/images/products/6ae97ee51300f.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "874c3b8ab7432e456bc3505d566d190ea98bea2d202c07e7f5b2be31ee1ca9de",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a81c1ca51339.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a81c1ca51339.jpeg",
    "localPath": "/assets/images/products/6a81c1ca51339.jpeg",
    "availableLocally": true,
    "bytes": 19863,
    "sha256": "1522857984ff50d75cd253dd3ec6f9e93860bf38c07e68679b1210d90417c387",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8892debbea8.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8892debbea8.jpeg",
    "localPath": "/assets/images/products/6a8892debbea8.jpeg",
    "availableLocally": true,
    "bytes": 20309,
    "sha256": "9b5c161493baacf52068f5775fb66b7f0ceacb89042be4067db3673b648c9c73",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a808f2ad810e.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a808f2ad810e.jpg",
    "localPath": "/assets/images/products/6a808f2ad810e.jpg",
    "availableLocally": true,
    "bytes": 19716,
    "sha256": "f8a10ec8de43437832c4d39d0322fcc3f643f2a50ae86f043ab81fb86efab277",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88954c86700.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88954c86700.jpeg",
    "localPath": "/assets/images/products/6a88954c86700.jpeg",
    "availableLocally": true,
    "bytes": 19533,
    "sha256": "7d227184a7dc21bcaad285d86da6c0d053374e62649bd5c9b729dd06b3fa2093",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae3469ec5a53.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae3469ec5a53.jpeg",
    "localPath": "/assets/images/products/6ae3469ec5a53.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "7ea47f3bc564e18aa5a815a5165e5c345e3bc5203a62043cf132de43377ad915",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a855062690ec.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a855062690ec.jpg",
    "localPath": "/assets/images/products/6a855062690ec.jpg",
    "availableLocally": true,
    "bytes": 49843,
    "sha256": "5e3520e1e2ee12c27abe8f2b9cffd5d46c0ba43a47dc6c82cc54bd214359973c",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888e4aca25a.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888e4aca25a.jpeg",
    "localPath": "/assets/images/products/6a888e4aca25a.jpeg",
    "availableLocally": true,
    "bytes": 19627,
    "sha256": "6ddbbb63fc788a105d1c2f8b36fb92b0c88b66ab69254136d76ee3dd4b431219",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888e6f1e455.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888e6f1e455.jpeg",
    "localPath": "/assets/images/products/6a888e6f1e455.jpeg",
    "availableLocally": true,
    "bytes": 20123,
    "sha256": "e2f48010cbfdc7d15cf2e3170a481134b7306d9bfd6c8dfa2945d898135ed54f",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a85af2253499.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a85af2253499.jpg",
    "localPath": "/assets/images/products/6a85af2253499.jpg",
    "availableLocally": true,
    "bytes": 102245,
    "sha256": "fa3598647655154c4ed8e5f5adb4dac8b739ce0d8110b3c7ceade74a3523faf3",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888d966f8ff.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888d966f8ff.jpeg",
    "localPath": "/assets/images/products/6a888d966f8ff.jpeg",
    "availableLocally": true,
    "bytes": 19383,
    "sha256": "e0b818676a3b18bee66609ae37d98b5d02f5de9f7820f208ad8b942bf4bcbcdc",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae34dd068706.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae34dd068706.jpeg",
    "localPath": "/assets/images/products/6ae34dd068706.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "7c4353e4e1bb3fdddc3e2b4b7da976a8018fc7fa8d4c9c6504db8a0113049b72",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88827521966.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88827521966.jpeg",
    "localPath": "/assets/images/products/6a88827521966.jpeg",
    "availableLocally": true,
    "bytes": 20231,
    "sha256": "f7cc705836991aedc65e39cc5975d0e6ce53335e37be99da93dd202df08d58f2",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae9ebaed5cf2.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae9ebaed5cf2.jpeg",
    "localPath": "/assets/images/products/6ae9ebaed5cf2.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "abcfad96b5a32117a71b3ff2c8398d1c7beb727dfde0261afcb0b3ae6025d4cc",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae9ebaed5e32.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae9ebaed5e32.jpeg",
    "localPath": "/assets/images/products/6ae9ebaed5e32.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "2fde76d330e018de6c449698e064bc0292cc5ccadcbf587fd8abbb28aa8ee39b",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ab20f3cc2fff.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ab20f3cc2fff.jpg",
    "localPath": "/assets/images/products/6ab20f3cc2fff.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "7b3a867127c188ccae4dcd98f1012e4cb8110a138dd47276e275c89779a31bdd",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae34f3016e1f.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae34f3016e1f.jpeg",
    "localPath": "/assets/images/products/6ae34f3016e1f.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "4e77c27087619b69d4f9e09e97c691836c9927ee73b3ceb7c28ad8744d491ad6",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a889000ee613.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a889000ee613.jpeg",
    "localPath": "/assets/images/products/6a889000ee613.jpeg",
    "availableLocally": true,
    "bytes": 20037,
    "sha256": "990f0be5d399cc269b0baa864aaac1b9fb5dd3d5bab093fedd73ed3fc3b8e578",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c27c5d7a4d.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c27c5d7a4d.jpg",
    "localPath": "/assets/images/products/6a8c27c5d7a4d.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "bbfd4f0aea778f45bfdcd7bd6475855f833e319f4a6736fa64ba62d205292ccb",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a85e36e5d06e.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a85e36e5d06e.jpg",
    "localPath": "/assets/images/products/6a85e36e5d06e.jpg",
    "availableLocally": true,
    "bytes": 49638,
    "sha256": "76a1b4290c10f03d0073eeeae6258add6a607953a0826838363b2ccbbab2d3fd",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a81c41f1719f.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a81c41f1719f.jpeg",
    "localPath": "/assets/images/products/6a81c41f1719f.jpeg",
    "availableLocally": true,
    "bytes": 20478,
    "sha256": "d5be7f84ee83db9f8ee6ee7d98d60e50f6ac7a6b45212aed3ef7af9e954371a8",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae349bd41520.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae349bd41520.jpeg",
    "localPath": "/assets/images/products/6ae349bd41520.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "9dd1b21066994d326f59077c9e970c06b426d43693cb971084783aad80536dc3",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c35ec513f2.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c35ec513f2.jpg",
    "localPath": "/assets/images/products/6a8c35ec513f2.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "5948735259b41b62ceac4cc5eb53550e242c9025b2aa1ed01e94bb96c307dbcc",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888e24d54c6.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888e24d54c6.jpeg",
    "localPath": "/assets/images/products/6a888e24d54c6.jpeg",
    "availableLocally": true,
    "bytes": 19351,
    "sha256": "175b76e9cc7e0225a5dcd29374c34dd5e8798d618ff36d6048352460f0cd083f",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888c49312ce.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888c49312ce.jpeg",
    "localPath": "/assets/images/products/6a888c49312ce.jpeg",
    "availableLocally": true,
    "bytes": 20355,
    "sha256": "1a117d0f1516f5042a9c65dad2af930c889f1cbf21b6414636899e12f4bc44f2",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae979a1338c7.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae979a1338c7.jpg",
    "localPath": "/assets/images/products/6ae979a1338c7.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "69394087c9cac9e25009b9ca0f6f231fbd989250a21ab0b87e20b1fd48da468e",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c3848267cd.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c3848267cd.jpg",
    "localPath": "/assets/images/products/6a8c3848267cd.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "e47f9f290ede22b54db38e501fbebc0767e11f9bd55d32f3eff4d374f9e5fba3",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a84ab115200b.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a84ab115200b.jpg",
    "localPath": "/assets/images/products/6a84ab115200b.jpg",
    "availableLocally": true,
    "bytes": 49745,
    "sha256": "e1adcb044e4e7144b4ae82927e98aa17aa9d2b76aa20212371e75ca681672acc",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8704aea373a.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8704aea373a.jpg",
    "localPath": "/assets/images/products/6a8704aea373a.jpg",
    "availableLocally": true,
    "bytes": 49966,
    "sha256": "ae82f65f8539e59885f1e86cf065dbae261582722f0bde3f295574e39837d407",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8b08726482a.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8b08726482a.jpg",
    "localPath": "/assets/images/products/6a8b08726482a.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "f770d14b6f4ef4acc359c98793aa1caf03e4d770a54de3a6757812a2eeb208a9",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae9ead188eee.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae9ead188eee.jpeg",
    "localPath": "/assets/images/products/6ae9ead188eee.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "5016c5b4f304c7dc87653d94db34c3e11831cee74d69e8017b551f1e6fd5abe7",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a85517d96923.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a85517d96923.jpg",
    "localPath": "/assets/images/products/6a85517d96923.jpg",
    "availableLocally": true,
    "bytes": 49970,
    "sha256": "4d8015818038c7a942aa2b9634fca82b206070a6fd5e5387c90588ad040910ae",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c2947a4bf5.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c2947a4bf5.jpg",
    "localPath": "/assets/images/products/6a8c2947a4bf5.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "4bb924618fb834b94679e8920fa71b6e57caded267f970aa15e38b56b77bda13",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a9188861c188.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a9188861c188.jpeg",
    "localPath": "/assets/images/products/6a9188861c188.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "edce843b1b34d336a881827538ea7b9475ca9a0d008ed23a326420b682a15a3b",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a870a5ab321a.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a870a5ab321a.jpg",
    "localPath": "/assets/images/products/6a870a5ab321a.jpg",
    "availableLocally": true,
    "bytes": 101008,
    "sha256": "4d90cec7e2aa971c988cc7517015f4c65b6858b8e13fc2f8f8ae4df8cfee3b26",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8882a32456c.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8882a32456c.jpeg",
    "localPath": "/assets/images/products/6a8882a32456c.jpeg",
    "availableLocally": true,
    "bytes": 20068,
    "sha256": "d72fd4b92cdf404ec5e7f8bf1b82b11f8bc70dfb3cc7e5be37bac9c75434a1e2",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae9d3b32db5a.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae9d3b32db5a.jpeg",
    "localPath": "/assets/images/products/6ae9d3b32db5a.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "1fa36017c20d425187ef9566118080324f2023b8b8c370515b176ddbf0555a06",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a85f8c4d4253.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a85f8c4d4253.jpg",
    "localPath": "/assets/images/products/6a85f8c4d4253.jpg",
    "availableLocally": true,
    "bytes": 49592,
    "sha256": "0dc7f61002d3dc610c0e2869cde320cd7ae85d54a2d4d6915efe8d9619998e7b",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888c7d1e351.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888c7d1e351.jpeg",
    "localPath": "/assets/images/products/6a888c7d1e351.jpeg",
    "availableLocally": true,
    "bytes": 19542,
    "sha256": "68c3c3e5b1eed1c49f922ac18b02091598394ed4a319b3fa1bf9e7d38e99f32f",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c40ce9464c.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c40ce9464c.jpg",
    "localPath": "/assets/images/products/6a8c40ce9464c.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "8d2691e7da5655532e0d98e07ad1e1867d2f4aaec1e6a91569d9c2c941856f3e",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c2a1381350.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c2a1381350.jpg",
    "localPath": "/assets/images/products/6a8c2a1381350.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "09c3d89d408ff07819a6f8ca8d93453a3334e24e72e5091f7000280c9383ecd4",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a81ff1370e8c.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a81ff1370e8c.jpeg",
    "localPath": "/assets/images/products/6a81ff1370e8c.jpeg",
    "availableLocally": true,
    "bytes": 19075,
    "sha256": "6eef31205a2277987f55078336d742935375f0288fcc6412e90ff954bef9f222",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8b08cb616c1.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8b08cb616c1.jpg",
    "localPath": "/assets/images/products/6a8b08cb616c1.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "8487c6048216cac2d07473e187feef43da36a11665b7f5ee385b52d1a61bbac4",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a81c457184f2.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a81c457184f2.jpeg",
    "localPath": "/assets/images/products/6a81c457184f2.jpeg",
    "availableLocally": true,
    "bytes": 19877,
    "sha256": "87fb04e3105ad902c53fb33540f10fba2d12e173876cadc198586c5988544a39",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c275f7b53b.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c275f7b53b.jpg",
    "localPath": "/assets/images/products/6a8c275f7b53b.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "35103dab4f9c17ae19b7e967532c39df56edb8939032bb2ff0409d9de289d988",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8890ba74c75.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8890ba74c75.jpeg",
    "localPath": "/assets/images/products/6a8890ba74c75.jpeg",
    "availableLocally": true,
    "bytes": 20175,
    "sha256": "1189448e3b66c841e754324a0916ac1ef432e866ff2e16e36a45d5091c38a76e",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6aa16cbc78886.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6aa16cbc78886.jpeg",
    "localPath": "/assets/images/products/6aa16cbc78886.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "c852cfcae92fa49fc026281cf29443dc95212564e66e8ba014430f7a611e346c",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c3dcc04a6e.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c3dcc04a6e.jpg",
    "localPath": "/assets/images/products/6a8c3dcc04a6e.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "78ef65e9f9e5fb83da9231aed51484cf1200b3f712c022e426867305665e53f6",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a85fa7ba4ab9.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a85fa7ba4ab9.jpg",
    "localPath": "/assets/images/products/6a85fa7ba4ab9.jpg",
    "availableLocally": true,
    "bytes": 50898,
    "sha256": "652030fff34ef5e07f4da444a8e04c13351ed85c3c921ec6e9515c732c6cddd3",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a87414a2d922.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a87414a2d922.jpg",
    "localPath": "/assets/images/products/6a87414a2d922.jpg",
    "availableLocally": true,
    "bytes": 100623,
    "sha256": "c80d066253ce262ab149b282b9b885163f82d085597c5e24478bb507ef17c020",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88959189ea1.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88959189ea1.jpeg",
    "localPath": "/assets/images/products/6a88959189ea1.jpeg",
    "availableLocally": true,
    "bytes": 20089,
    "sha256": "1cb8698f0a61b967d6da396a54b94a06964a703b664755764f7cccb757423d91",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c41f0b2eac.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c41f0b2eac.jpg",
    "localPath": "/assets/images/products/6a8c41f0b2eac.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "731588b7a5e0c2f82a279d097fb9923e81939f63b75a9222dc1ba9305d1af289",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8949977520f.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8949977520f.jpg",
    "localPath": "/assets/images/products/6a8949977520f.jpg",
    "availableLocally": true,
    "bytes": 79872,
    "sha256": "69b920ed1394b5f6c638b6d92d73001c522241af89ba1bab586cac875ec5229c",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6aa15549943f6.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6aa15549943f6.jpeg",
    "localPath": "/assets/images/products/6aa15549943f6.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "09c22551490eae017431af139ed5d4676ca62257bdcb02fb667d95ee0f63b92f",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae9808a9c70f.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae9808a9c70f.jpg",
    "localPath": "/assets/images/products/6ae9808a9c70f.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "08ca4375dc1a3c627276261345299d513dc6e6272bcf64ae6a19a7d41461a01d",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8881fee3b97.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8881fee3b97.jpeg",
    "localPath": "/assets/images/products/6a8881fee3b97.jpeg",
    "availableLocally": true,
    "bytes": 19883,
    "sha256": "fd059f5c62496867f81fcf7f81a6203f9a67601e28de0fc44c3c7f4b2eefb29d",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88fded64b2f.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88fded64b2f.jpeg",
    "localPath": "/assets/images/products/6a88fded64b2f.jpeg",
    "availableLocally": true,
    "bytes": 20334,
    "sha256": "b9a22bac692276008ca33216d644134d44bda1136a032d8da7381b58aaf363db",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a85fc332aba9.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a85fc332aba9.jpg",
    "localPath": "/assets/images/products/6a85fc332aba9.jpg",
    "availableLocally": true,
    "bytes": 49932,
    "sha256": "64d0e9c35711ff43638fde90805a89648a7039178731ffb2ed3204e52bc20554",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae34ade41cd4.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae34ade41cd4.jpeg",
    "localPath": "/assets/images/products/6ae34ade41cd4.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "dcbf9b73cfb0fcbb6370de06811b9352dc1964f16f85f462b78631858bfb33d9",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c428d7b4a0.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c428d7b4a0.jpg",
    "localPath": "/assets/images/products/6a8c428d7b4a0.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "9814852ed385024ae798147c7f54827318844a28c5b11f4742cacdaf964d67e8",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae9e468b15f1.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae9e468b15f1.jpeg",
    "localPath": "/assets/images/products/6ae9e468b15f1.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "7058e44b8c38a07d354cefd627444c2ce794b292da6560e5b9de840222ad5ed4",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a889383a8482.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a889383a8482.jpeg",
    "localPath": "/assets/images/products/6a889383a8482.jpeg",
    "availableLocally": true,
    "bytes": 19930,
    "sha256": "cf691f60613eb249aef21da45f11613771381be2370cb6cd7a89608c5cfbf622",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a85a237bd204.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a85a237bd204.jpg",
    "localPath": "/assets/images/products/6a85a237bd204.jpg",
    "availableLocally": true,
    "bytes": 49710,
    "sha256": "9667642938247b91016b16befc15aa4965e5f7b5322ed50ebf85a11c06720482",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a894f5797b8e.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a894f5797b8e.jpg",
    "localPath": "/assets/images/products/6a894f5797b8e.jpg",
    "availableLocally": true,
    "bytes": 79872,
    "sha256": "fffc8e4319de122ec00b9b7d7895027d9c88ce4ff05f87e4119e58baf81695d8",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae97d04a9fee.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae97d04a9fee.jpg",
    "localPath": "/assets/images/products/6ae97d04a9fee.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "c945dfbb3439b0c9786e1c835e712a9968623728bb46d2625a8872b13be1f6f7",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a889111e5e58.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a889111e5e58.jpeg",
    "localPath": "/assets/images/products/6a889111e5e58.jpeg",
    "availableLocally": true,
    "bytes": 20222,
    "sha256": "46dbc942a7f1a9917e57d698844aaa28b7df97bcb7c444fdea80fa3c200db222",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a85fd5706b56.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a85fd5706b56.jpg",
    "localPath": "/assets/images/products/6a85fd5706b56.jpg",
    "availableLocally": true,
    "bytes": 49481,
    "sha256": "ef3bf0e9928bbb62400dd258a954d82e6bd85ad074657d3e0c081a9b98deb6ac",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c964677125.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c964677125.jpeg",
    "localPath": "/assets/images/products/6a8c964677125.jpeg",
    "availableLocally": true,
    "bytes": 20005,
    "sha256": "259c32e81ff6035a6c2b312c05ab5020ff03172462efd0d467102bb84248422c",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a874250c2d36.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a874250c2d36.jpg",
    "localPath": "/assets/images/products/6a874250c2d36.jpg",
    "availableLocally": true,
    "bytes": 101082,
    "sha256": "749700ae48abb7f4964d09c7a7c749c324cfab652a23f849ccd3085fc58adee7",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a888bfe8e358.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a888bfe8e358.jpeg",
    "localPath": "/assets/images/products/6a888bfe8e358.jpeg",
    "availableLocally": true,
    "bytes": 20463,
    "sha256": "4eef389e43f752f1521f464fe7b7b0c8fce70d4644b408bfaf4d33192e07662c",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8891cb0a4ef.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8891cb0a4ef.jpeg",
    "localPath": "/assets/images/products/6a8891cb0a4ef.jpeg",
    "availableLocally": true,
    "bytes": 19201,
    "sha256": "71de30e00db03169177c1119ab24d6f6ed7c05df5123e9b912a3a629eeadf363",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a86b4ef74793.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a86b4ef74793.jpg",
    "localPath": "/assets/images/products/6a86b4ef74793.jpg",
    "availableLocally": true,
    "bytes": 50120,
    "sha256": "5aef597c6c322555cd5dc9d2172f83b65502017d5e11b121b8c03ff68d538043",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6acb6f6c9d793.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6acb6f6c9d793.jpg",
    "localPath": "/assets/images/products/6acb6f6c9d793.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "3003327823433ea6bc59ddc12007f288c0e1385b638178b9cad71162c73d5c74",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a86613f0590c.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a86613f0590c.jpg",
    "localPath": "/assets/images/products/6a86613f0590c.jpg",
    "availableLocally": true,
    "bytes": 50151,
    "sha256": "10a440dacf15512f8be568792709ca34a77e2b2ee1def4f95be23d9ee9b5fb5c",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c3f6be20bb.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c3f6be20bb.jpg",
    "localPath": "/assets/images/products/6a8c3f6be20bb.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "cfae75edf71c9b5dea4e70072f492abb32c349307bcb73931706acd5b6d65688",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a9193ae1bfd1.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a9193ae1bfd1.jpeg",
    "localPath": "/assets/images/products/6a9193ae1bfd1.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "9fba2e1fbc3f3339f8b6a8018da481e8f6d03134e84f3eb4fe79732de7a8ecec",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a88902c5841a.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a88902c5841a.jpeg",
    "localPath": "/assets/images/products/6a88902c5841a.jpeg",
    "availableLocally": true,
    "bytes": 19071,
    "sha256": "478da14b19945ea06a1dbecb5c0eaa5076fb22966974caea0f4906d544856147",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c3d69c1f44.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c3d69c1f44.jpg",
    "localPath": "/assets/images/products/6a8c3d69c1f44.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "9166958579bba41ed3fa9101c6614f447e200a25bc8e61b31c12bfcb73de840f",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a8c96a257310.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a8c96a257310.jpeg",
    "localPath": "/assets/images/products/6a8c96a257310.jpeg",
    "availableLocally": true,
    "bytes": 20086,
    "sha256": "197ae8e014bf5045dd3f3152b2ab50a3accb52266d0077aaa5c65b7a25d64459",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a89a5f25576d.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a89a5f25576d.jpg",
    "localPath": "/assets/images/products/6a89a5f25576d.jpg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "6f50b63b8cbb1ae8fd8969d833a97ed7bc2371091753032f45bad7132b8ce55b",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a85fe932449f.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a85fe932449f.jpg",
    "localPath": "/assets/images/products/6a85fe932449f.jpg",
    "availableLocally": true,
    "bytes": 49686,
    "sha256": "4e5b1acc005e90abb49aa2fdb5ede0d4f405b1f9856e0542d541b276eb7911f5",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6a86a08625f34.jpg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6a86a08625f34.jpg",
    "localPath": "/assets/images/products/6a86a08625f34.jpg",
    "availableLocally": true,
    "bytes": 50273,
    "sha256": "08fde5a713889c08dd9df46b62562c64f2929b2c21a9d6d726ff1f0a43704333",
    "mediaType": "image/jpeg"
  },
  {
    "filename": "6ae34330b1995.jpeg",
    "kind": "product",
    "originalUrl": "https://decornxt.com/uploads/products/6ae34330b1995.jpeg",
    "localPath": "/assets/images/products/6ae34330b1995.jpeg",
    "availableLocally": true,
    "bytes": 100352,
    "sha256": "c357847ba9094140df9128dfea97c18dd69851b5767f4bdde3a6bd46536b066a",
    "mediaType": "image/jpeg"
  }
];

export const SETTINGS_ASSETS = {
  logo: ASSETS_MANIFEST.find((a) => a.filename === '6a807bb094288.png')!,
  heroBanner: ASSETS_MANIFEST.find((a) => a.filename === '6ac2927584a1e.jpeg')!,
  splashVideo: ASSETS_MANIFEST.find((a) => a.filename === '6aea295b742db.mp4')!,
} as const;

export const ASSET_BY_ORIGINAL_URL: ReadonlyMap<string, AssetEntry> = new Map(
  ASSETS_MANIFEST.map((entry) => [entry.originalUrl, entry]),
);

export const ASSET_BY_FILENAME: ReadonlyMap<string, AssetEntry> = new Map(
  ASSETS_MANIFEST.map((entry) => [entry.filename, entry]),
);

/** Resolve a local asset path when extracted in REA evidence, or null when binary bytes were unavailable. */
export function resolveLocalAssetPath(originalUrl: string | null): string | null {
  if (!originalUrl) {
    return null;
  }
  return ASSET_BY_ORIGINAL_URL.get(originalUrl)?.localPath ?? null;
}
