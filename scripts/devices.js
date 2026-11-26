// Every iPhone and iPad screen that runs current iOS and iPadOS, as iOS reports it to a
// web app: the portrait width and height in points, and the pixel ratio. iOS shows a
// Launch Screen only when one matches the screen exactly, so a size missing here gets a
// plain screen instead. Add a row when Apple ships a new screen size.

export const DEVICES = [
  // iPhone
  { width: 375, height: 667, ratio: 2 }, // SE (2nd and 3rd generation)
  { width: 375, height: 812, ratio: 3 }, // 11 Pro, 12 mini, 13 mini
  { width: 414, height: 896, ratio: 2 }, // 11
  { width: 414, height: 896, ratio: 3 }, // 11 Pro Max
  { width: 390, height: 844, ratio: 3 }, // 12, 13, 14, 16e
  { width: 428, height: 926, ratio: 3 }, // 12 Pro Max, 13 Pro Max, 14 Plus
  { width: 393, height: 852, ratio: 3 }, // 14 Pro, 15, 15 Pro, 16
  { width: 430, height: 932, ratio: 3 }, // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  { width: 402, height: 874, ratio: 3 }, // 16 Pro, 17, 17 Pro
  { width: 420, height: 912, ratio: 3 }, // Air
  { width: 440, height: 956, ratio: 3 }, // 16 Pro Max, 17 Pro Max
  // iPad
  { width: 744, height: 1133, ratio: 2 }, // mini (6th generation, A17 Pro)
  { width: 768, height: 1024, ratio: 2 }, // mini (5th generation)
  { width: 810, height: 1080, ratio: 2 }, // iPad 10.2-inch (8th and 9th generation)
  { width: 820, height: 1180, ratio: 2 }, // iPad (10th generation, A16), Air 10.9 and 11-inch
  { width: 834, height: 1112, ratio: 2 }, // Air (3rd generation)
  { width: 834, height: 1194, ratio: 2 }, // Pro 11-inch (1st to 4th generation)
  { width: 834, height: 1210, ratio: 2 }, // Pro 11-inch (M4 and later)
  { width: 1024, height: 1366, ratio: 2 }, // Pro 12.9-inch, Air 13-inch
  { width: 1032, height: 1376, ratio: 2 }, // Pro 13-inch (M4 and later)
];
