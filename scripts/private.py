"""What must not be kept about people: contacts, and the names neighbours gave to private houses on the open map. Used by the fetch_*.py scripts."""
import re
HOME = re.compile(r"^nhà\s+(anh|chị|chú|cô|bác|ông|bà|em|dì|cậu|mợ|cụ)\s", re.I)
BUSINESS = re.compile(r"homestay|hotel|khách sạn|nhà nghỉ|villa|quán|tiệm|shop|cafe|cà phê", re.I)
CONTACT_KEY = re.compile(r"phone|e-?mail|fax|mobile|whatsapp|zalo|^(contact:|website|url|source|note|description|fixme|image|operator:wiki)")
CONTACT = re.compile(r"\S@[\w-]+\.\w|^\+?84[\d ._-]{7,}$|^0\d[\d ._-]{7,}$")
TRADE = ("amenity", "shop", "tourism", "office", "craft", "leisure", "healthcare")

def private_house(name, tags={}):
    return bool(name and HOME.match(name) and not BUSINESS.search(name) and not any(k in tags for k in TRADE))

def clean_tags(tags):
    home = private_house(tags.get("name"), tags)
    return {k: v for k, v in tags.items() if not (CONTACT_KEY.search(k) or CONTACT.search(str(v)) or home and k.startswith(("name", "addr:")))}
