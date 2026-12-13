(function (root) {
  "use strict";

  const brand = {
    title: "UNDIAGNOSED",
    studio: "PINE TREE HILL STUDIO",
    legacyProfile: "Misdiagnosed"
  };
  if (typeof module === "object" && module.exports) module.exports = brand;
  else root.UGBrand = brand;
})(globalThis);
