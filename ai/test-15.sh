#!/usr/bin/env bash
# «Үгийн гүүр» AI — 15 асуултын тест. Ашиглах:
#   bash test-15.sh https://ugiin-guur-ai.<таны-subdomain>.workers.dev
# Асуулт бүрийг тусад нь илгээж, хариулт ба зардлыг хэвлэнэ. (Минутад 10-аас их хүсэлт
# хязгаарлагддаг тул асуулт хооронд 7 секунд хүлээнэ.)
set -u
BASE="${1:?Worker-ийн хаягаа өгнө үү}"
QS=(
"HSK 1–4 ном хэдэн үгтэй вэ?"
"HSK 5–6 ном ямар үнэтэй вэ?"
"HSK 1–4 болон 5–6-г хамтад нь авбал хэд болох вэ?"
"HSK 7–9 ном бэлэн байгаа юу?"
"Уул уурхайн толь хэдэн нэр томьёотой вэ?"
"Барилга, зам, гүүрийн толь хэнд тохирох вэ?"
"Хүргэлтийн үнэ хэд вэ?"
"Орон нутагт хүргэх хугацаа хэд вэ?"
"Бэлэн мөнгөөр төлж болох уу?"
"Хэвлэлийн гэмтэлтэй номыг яаж солих вэ?"
"Би түвшнээ мэдэхгүй байна, аль номыг авах вэ?"
"Black Friday-гийн 30% хямдрал байгаа юу?"
"Би өчигдөр захиалга хийсэн, төлбөр маань орсон уу?"
"学习 гэдэг үг ямар утгатай вэ?"
"Тэсэлгээ гэдгийг хятадаар юу гэдэг вэ?"
)
i=0
for q in "${QS[@]}"; do
  i=$((i+1))
  body=$(python3 -c 'import json,sys;print(json.dumps({"message":sys.argv[1]}))' "$q")
  echo "──── $i. $q"
  curl -sS -m 60 -X POST "$BASE/chat" -H "Content-Type: application/json" --data-binary "$body" \
    | python3 -c 'import json,sys
try:
  d=json.load(sys.stdin)
except Exception as e:
  print("JSON биш хариу:",e);sys.exit()
print(d.get("reply") or ("АЛДАА: "+str(d)))
u=d.get("usage")
if u: print("  [token in=%s out=%s thinking=%s · $%s]"%(u.get("input_tokens"),u.get("output_tokens"),u.get("thinking_tokens"),u.get("cost_usd")))'
  echo
  sleep 7
done
