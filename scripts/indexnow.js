const urls = [
  "https://acfun233333-boop.github.io/blox-fruits-trade-calculator/",
  "https://acfun233333-boop.github.io/blox-fruits-trade-calculator/zh/",
  "https://acfun233333-boop.github.io/blox-fruits-trade-calculator/ja/",
  "https://acfun233333-boop.github.io/blox-fruits-trade-calculator/es/",
  "https://acfun233333-boop.github.io/blox-fruits-trade-calculator/pt/",
  "https://acfun233333-boop.github.io/blox-fruits-trade-calculator/blox-fruits-value-list.html",
  "https://acfun233333-boop.github.io/blox-fruits-trade-calculator/kitsune-fruit-value-trade.html",
  "https://acfun233333-boop.github.io/blox-fruits-trade-calculator/dragon-fruit-value-trade.html",
  "https://acfun233333-boop.github.io/blox-fruits-trade-calculator/dough-fruit-value-trade.html",
  "https://acfun233333-boop.github.io/blox-fruits-trade-calculator/perm-buddha-trade-value.html",
  "https://acfun233333-boop.github.io/blox-fruits-trade-calculator/blox-fruits-40-percent-value-difference.html"
];
fetch("https://api.indexnow.org/indexnow", { method:"POST", headers:{"Content-Type":"application/json; charset=utf-8"}, body: JSON.stringify({host:"acfun233333-boop.github.io",key:"f4c8a9e2b7d14036958e2a1c6f3b0d94",keyLocation:"https://acfun233333-boop.github.io/blox-fruits-trade-calculator/f4c8a9e2b7d14036958e2a1c6f3b0d94.txt",urlList:urls}) }).then(r=>console.log("IndexNow HTTP",r.status));
