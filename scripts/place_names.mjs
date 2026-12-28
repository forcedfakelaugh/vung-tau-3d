// What a place sells and what is written on its sign.
import { plain } from './streets_model.mjs';

// Order is shared with src/facadeSigns.js. From `school` on: no shop front, only a name board.
export const TRADES = { food: 0, cafe: 1, grocery: 2, seafood: 3, fashion: 4, health: 5, repair: 6, hotel: 7, beauty: 8, office: 9, gifts: 10, bar: 11, school: 12, public: 13, worship: 14 };
const T = TRADES, WORDS = [                                // the name says more than the category; first match wins
  [T.gifts, /\b(hoa tuoi|shop hoa|dien hoa|tiem hoa)\b/],
  [T.repair, /\b(sua (xe|chua|dien|may|khoa|iphone)|rua xe|garage|o to|oto|auto|xe may|xe dap|bike|motor|motorbike|dien may|dien lanh|dien tu|dien thoai|iphone|laptop|may tinh|computer|camera|honda|yamaha|lop xe|vat lieu|noi that|cua sat|nhom|inox|mobile|phone|vien thong|the gioi di dong|fpt shop|dien nuoc)\b/],
  [T.health, /\b(nha thuoc|pharmacy|pharmacity|long chau|thuoc tay|nha khoa|dental|phong kham|clinic|mat kinh|optic|thu y|pet|dong y|benh vien|hospital|y te|an khang)\b/],
  [T.office, /\b(ngan hang|bank|vietcombank|sacombank|agribank|techcombank|bidv|vietinbank|atm|bao hiem|cong ty|cty|bat dong san|real estate|travel|du lich|tour|luat|cong chung|cam do|pawn|nha dat|xe khach|limousine)\b/],
  [T.school, /\b(truong (mam non|mau giao|tieu hoc|thcs|thpt|tieu|cao dang|dai hoc)|mam non|tieu hoc|thcs|thpt|anh ngu|ngoai ngu|english|trung tam gd\w*|kindergarten|school|academy)\b/],
  [T.worship, /\b(chua|tinh xa|tinh that|thien vien|ni vien|nha tho|giao xu|pagoda|temple|church|mieu|dinh than|thanh that)\b/],
  [T.hotel, /\b(khach san|hotel|nha nghi|motel|hostel|guest ?house|homestay|villa|resort|khu nghi|nha khach|biet thu|ks|aparthotel|condotel|apartment|can ho|suites?)\b/],
  [T.seafood, /\b(hai san|seafood|oc|ghe|ca duoi|tom hum)\b/],
  [T.cafe, /\b(ca ?phe|cafe|cafeteria|coffee|caf|tra sua|tea|milk ?tea|tra|kem|sinh to|nuoc mia|highlands|phuc long|juice|che|yaourt|sua chua)\b/],
  [T.beauty, /\b(spa|salon|hair|nails?|toc|barber|massage|beauty|tham my|phun xam|tattoo|makeup|cosmetics?|my pham|goi dau|skin ?care)\b/],
  [T.bar, /\b(karaoke|bar|pub|beer|bia|club|lounge|billiards?|bida|phong tra|ktv)\b/],
  [T.food, /\b(quan|nha hang|restaurant|bun|pho|com|banh|lau|nuong|bbq|mi|hu tieu|chao|bo|ga|vit|de|pizza|sushi|kitchen|bep|an vat|chay|food|nem|xoi|goi|mien|kfc|lotteria|jollibee)\b/],
  [T.grocery, /\b(tap hoa|sieu thi|mart|minimart|winmart|vinmart|circle k|bach hoa|gs25|ministop|store|trai cay|gao|thuc pham|rau|dai ly|cho|market|dac san|kho)\b/],
  [T.fashion, /\b(thoi trang|fashion|shop|giay|dep|ao dai|vay|quan ao|tui|boutique|clothes|clothing|may|vai|sneakers?|jeans|sleepwear|do boi|bikini|bra|baby|kids|be)\b/],
  [T.gifts, /\b(hoa|flowers?|qua|gifts?|sach|book|photo|studio|tranh|vang|jewelry|trang suc|do choi)\b/],
];
const CAT = [
  [T.hotel, /^(hotel|lodging|resort|motel|hostel|guest_house|apartment|private_lodging|bed_and_breakfast)$/], [T.cafe, /^(cafe|coffee_shop|non_alcoholic_beverage_venue|smoothie_juice_bar|ice_cream)$|^shop:(coffee|tea)$/],
  [T.food, /^(restaurant|casual_eatery|fast_food|fast_food_restaurant|food_and_drink|food_service|food_court|food_truck_stand)$/], [T.bar, /^(bar|pub|lounge|dance_club|nightclub|karaoke_box|music_venue|alcoholic_beverage_venue|arcade|biergarten)$/],
  [T.seafood, /^shop:seafood$/], [T.grocery, /^(convenience_store|food_and_beverage_store|warehouse_club_store|market|marketplace|farmers_market|discount_store|department_store|shopping_mall|supplier_or_distributor)$|^shop:(convenience|supermarket|greengrocer|butcher|alcohol|beverages|bakery|kiosk|general|variety_store|mall|department_store|farm|confectionery|deli|rice)$/],
  [T.fashion, /^(fashion_and_apparel_store|sporting_goods_store)$|^shop:(clothes|shoes|bag|boutique|fabric|tailor|baby_goods|sports|fashion_accessories|jewelry)$/],
  [T.health, /^(pharmacy_and_drug_store|pharmacy|dental_clinic|dentist|clinic|doctors|hospital|health_care|outpatient_care_facility|vision_or_eye_care_clinic|veterinary|animal_or_pet_service|animal_and_pet_store|diagnostics_imaging_or_lab_service|medical_service|specialized_health_care|surgery|complementary_and_alternative_medicine)$|^shop:(optician|chemist|medical_supply|pet)$/],
  [T.repair, /^(electronics_store|hardware_home_and_garden_store|automotive_service|auto_dealer|vehicle_dealer|vehicle_service|vehicle_parts_store|technical_service|gas_station|fuel|car_wash|rental_service|recreational_equipment_rental|car_rental|motorcycle_rental|musical_instrument_and_pro_audio_store)$|^shop:(electronics|mobile_phone|computer|motorcycle|car|car_repair|motorcycle_repair|bicycle|hardware|doityourself|furniture|appliance|electrical|paint|hifi|houseware|tyres|trade|bathroom_furnishing|lighting)$/],
  [T.beauty, /^(personal_or_beauty_service|wellness_service|personal_care_and_beauty_store|fitness_studio|gym|spa|fitness_centre)$|^shop:(hairdresser|beauty|cosmetics|massage|tattoo)$/],
  [T.gifts, /^(flowers_and_gifts_store|books_music_and_video_store|arts_crafts_and_hobby_store|toys_and_games_store|specialty_store|second_hand_store|art_gallery|shopping|printing_service|laundry_service)$|^shop:/],
  [T.office, /^(bank_or_credit_union|bank|atm|financial_service|travel_service|real_estate_service|corporate_or_business_office|professional_service|insurance|company|estate_agent|travel_agent|lawyer|legal_service|attorney_or_law_firm|taxi_or_ride_share_service|shipping_or_delivery_service|post_office|design_service|media_service|building_or_construction_service|event_or_party_service|b2b_service|travel_and_transportation)$/],
  [T.school, /^(education|specialty_school|elementary_school|middle_school|high_school|preschool|kindergarten|school|college_university|college|university|tutoring_service|place_of_learning|language_school|campus_building)$/],
  [T.public, /^(government_office|government|police_station|police|community_center|community_centre|museum|library|theatre|theatre_venue|movie_theater|cinema|cultural_center|townhall|fire_station|courthouse|stadium_arena)$/],
  [T.worship, /^(buddhist_place_of_worship|christian_place_of_worship|place_of_worship|religious_organization)$/],
];
const NEVER = /^(beach|park|mountain|lake|public_fountain|geographic_entities|parking|motorcycle_parking|golf_course|playground|toilets|bench|shelter|swimming_pool|pitch|garden|viewpoint|attraction|artwork|information|picnic_site|monument|lighthouse|fountain|bus_station|ferry_terminal|marina|sport_league|sport_team|youth_organization|social_or_community_service|home_service|agricultural_service|b2b_industrial_and_machine_service|manufacturer|family_service|civic_organization)$/;
export function tradeOf(name, cat) {
  if (cat && NEVER.test(cat)) return -1; const k = ` ${plain(name)} `, byCat = cat ? CAT.find(([, r]) => r.test(cat))?.[0] ?? -1 : -1;
  if (byCat >= T.school || byCat === T.office && /bank|atm/.test(cat)) return byCat;
  const w = WORDS.find(([, r]) => r.test(k))?.[0] ?? -1;
  // "Hải Sản" beats restaurant, "Khách sạn" beats historic_site; but a clothes shop called "Bơ" is not an eatery
  if (byCat < 0) return cat || w === T.hotel ? w : -1;
  if (byCat === T.food && [T.seafood, T.cafe, T.bar, T.hotel].includes(w) || byCat === T.repair && w === T.hotel || byCat === T.food && w === T.gifts || byCat === T.gifts && w >= 0 || byCat === T.office && w >= 0 && w !== T.gifts && w !== T.fashion || byCat === T.cafe && w === T.food && /\b(bun|pho|com|banh|lau)\b/.test(k) || w === T.health && byCat !== T.hotel) return w;
  return byCat;
}

export const hasMarks = s => /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i.test(s.normalize('NFC'));
const GENERIC = /\b(khach san|hotel|nha nghi|motel|nha hang|restaurant|quan an|quan|cafe|ca phe|caphe|coffee|shop|cua hang|homestay|resort|spa|salon|hair|villa|vung tau|vungtau|tp|vt|the|and|hai san|seafood|chi nhanh|co so|cs|cn|luxury|boutique|apartment|house|tiem|store|cong ty|tnhh|bar|karaoke)\b/g;
const core = s => plain(s).replace(/\//g, ' ').replace(GENERIC, ' ').replace(/\s+/g, ' ').trim();
export function sameName(a, b) {
  const p = core(a), q = core(b), x = plain(a), y = plain(b); if (x === y || x.replace(/ /g, '') === y.replace(/ /g, '')) return true; if (!p || !q) return false; if (p.replace(/ /g, '') === q.replace(/ /g, '')) return true;
  const A = new Set(p.split(' ')), B = new Set(q.split(' ')), n = [...A].filter(t => B.has(t)).length; return n >= 2 && n / Math.min(A.size, B.size) >= .99 && n / Math.max(A.size, B.size) >= .5;
}
const CITY = /(?<!Rịa[–\s]*)[\s,\-–|(]*(tại |ở |tp\.? ?|thành phố )?(v[uũ]ng t[aàầ]u|vungtau)( city)?\)?[\s.]*$/iu;
export function signName(name, streetKeys) {              // the words a sign painter would keep
  let s = name.normalize('NFKC').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} &'’.,+\-–|:()/@!]/gu, ' ').replace(/\s+/g, ' ').replace(/Bà Rịa\s*[-–]\s*Vũng Tàu/giu, 'Bà Rịa–Vũng Tàu').trim();
  const parts = s.split(/\s*[|:(),]\s*|\s+[-–]+\s*|\s*[-–]+\s+/).map(t => t.trim()).filter(Boolean);
  const address = t => { const k = ` ${plain(t)} `; return /\d/.test(k) && streetKeys.some(q => q.length > 4 && k.includes(` ${q} `)) || /^\s*(phuong|p|tp|cs|co so|cn|chi nhanh|so|duong)\b[ .]*\d*\s*$/.test(k); };
  s = parts[0] ?? ''; for (const t of parts.slice(1)) if (!address(t) && (s.length < 4 || plain(s).match(/^(khach san|nha hang|cafe|ca phe|quan|hotel|shop|nha nghi|cua hang)$/))) s += ` ${t}`;
  if (address(s)) s = s.replace(/[\s\-–]*(số )?\d+[\dA-Za-z/]*\s+\p{L}.*$/u, '').trim() || s;
  const cut = s.replace(CITY, '').trim(); if (cut.length > 3 && !/^(khach san|hotel|nha hang|cafe|ca phe|homestay|villa|quan|shop|resort|beach|apartment|du lich|the|spa)$/.test(plain(cut))) s = cut;
  s = s.replace(/^[\s.,'!&/+-]+|[\s.,'&/+-]+$/g, '');
  if (s.length > 60) { const w = s.slice(0, 60); s = w.slice(0, w.lastIndexOf(' ')).replace(/\s+(và|&|-|của|cho|the|and|of)$/i, ''); }
  return /\p{L}{2}|\d/u.test(s) && !/^(so|ngo|hem|hoa|anh|lax|nha|xanh|vila|villa|quan|cho|shop|hotel|khach san|cafe|homestay|spa|can ho|apartment|resort|nha hang|so \d+|\d+)$/.test(plain(s)) ? s : null;
}
