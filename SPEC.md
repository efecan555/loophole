# Proje Planı: LOOPHOLE (Bounded Formal Model Checker for Transaction Policies)
- Yarışma: AI OpenBuild (Öğrenci Hackathonu, Teslim: 11 Aralık 2026)
- Kapsam (Dürüst Sınır): Yalnızca sayılabilir, işlem bazlı kurallar (kampanya, puan/sadakat sistemleri, oyun ekonomileri). Öznel/tarih bazlı hukuki ifadeler ("reasonable cause", "good faith") açıkça "Cannot Model" olarak reddedilir.
- Çözülen Problem: Doğal dildeki işlem kurallarını katı bir State Machine DSL'e derler, deterministik BFS + Karp-Miller Baskınlık (Dominance) kontrolüyle sonsuza kadar tekrarlanabilir değer/para üretim döngülerini adım adım kanıtlar, ardından tek cümlelik kural yaması üretip hem açığın kapandığını hem de meşru kullanıcı testlerinin (legitimate user flows) bozulmadığını sınırlı model kontrolüyle doğrular.
- State Machine DSL Şeması (src/engine/types.ts):
  - variables: Record<string, { initial: number, min: number, max: number, unit?: string, isValueAsset?: boolean }>
  - actions: Array<{ id: string, label: string, clauseRef: string, conditions: Array<{ var: string, op: ">=" | "<=" | ">" | "<" | "==", value: number }>, effects: Array<{ var: string, op: "add" | "sub" | "set", value: number }> }>
  - legitimateFlows: Array<{ id: string, label: string, actionSequence: string[], expectedCheck: Array<{ var: string, op: ">=" | "<=" | ">" | "<" | "==", value: number }> }>
  - unmodelableClauses?: Array<{ text: string, reason: string }>
- Kapsam Dışı (Yasak): Ağır graf/node görselleştirmesi, çoklu dil, kullanıcı girişi (Auth), veritabanı, sohbet kutusu (chat UI).
