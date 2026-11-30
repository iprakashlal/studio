#!/usr/bin/env python3
"""Makes the restaurant template's Café starter (starters/cafe.json) from its Restaurant starter (content.json): the same
website, with a café's hours, words, menu and sections. Run again after content.json changes:
  python3 scripts/make-cafe-starter.py [theme.json]   (theme.json: the café theme's values, else the current one is kept)"""
import copy, json, os, sys
here = os.path.join(os.path.dirname(__file__), "..", "public", "templates", "restaurant")
c = json.load(open(os.path.join(here, "content.json"), encoding="utf-8"))
out_path = os.path.join(here, "starters", "cafe.json")
old = json.load(open(out_path, encoding="utf-8")) if os.path.exists(out_path) else None
c = copy.deepcopy(c)
if len(sys.argv) > 1: c["theme"] = {**c["theme"], **json.load(open(sys.argv[1]))}
elif old: c["theme"] = old["theme"]

c["brand"].update(name="Picaffectz Café", tagline="Good coffee, slow mornings")
c["hero"].update(eyebrow="Café & bakery · Pune", title="Good coffee,\n*slow* mornings.",
  lede="Freshly roasted coffee, bakes out of the oven from 7 am and breakfast all day. Stay for a while, or take it to go.",
  ctaPrimary="Order now", ctaPrimaryTarget="ordering", ctaSecondary="See the menu", ctaSecondaryTarget="food",
  stamp="Fresh coffee · Baked every morning", badges=["Open from 7 am", "Vegan milk at no extra cost", "Free Wi-Fi"])
c["highlights"]["items"] = [
  {"icon": "cup", "title": "Roasted weekly", "body": "Beans from Indian estates, roasted in small batches every week."},
  {"icon": "leaf", "title": "Baked every morning", "body": "Croissants, loaves and cakes out of the oven before we open."},
  {"icon": "bowl", "title": "Breakfast all day", "body": "Eggs, toasts and bowls from opening to closing."},
  {"icon": "wifi", "title": "Stay a while", "body": "Free Wi-Fi, plug points and a quiet corner to work."}]
c["about"].update(title="A neighbourhood café", signature="The Picaffectz Café team",
  body="We opened with one espresso machine, a small oven and a love of slow mornings. Today the coffee is roasted every week and the bakes are made in house, but the idea is the same: good coffee, honest food and a place to sit for a while.",
  facts=[{"value": "7 am", "label": "Open from"}, {"value": "30", "label": "Seats"}, {"value": "4.8★", "label": "Guest rating"}])
c["specials"].update(eyebrow="Our favourites", title="What regulars order", lede="The cups and plates people come back for.", items=[
  {"name": "Flat white", "desc": "Double ristretto, silky milk. Our house blend.", "price": "220", "tag": "Most ordered", "diet": "veg", "image": None},
  {"name": "Almond croissant", "desc": "Baked every morning, filled with almond cream.", "price": "190", "tag": "Baked today", "diet": "veg", "image": None},
  {"name": "Avocado toast", "desc": "Sourdough, smashed avocado, chilli, lime and seeds.", "price": "360", "tag": "All day", "diet": "vegan", "image": None}])
def it(name, desc, price, diet="veg", allergens="", variants=None, tag=""):
  return {"name": name, "desc": desc, "price": price, "diet": diet, "spice": "", "tag": tag, "allergens": allergens, "image": None, "variants": variants or [], "soldOut": False}
c["food"].update(title="On the menu", lede="Coffee, tea, breakfast and bakes, all day. Plant milks are free: just ask.",
  note="Prices are in rupees and include taxes.", categories=[
  {"name": "Coffee", "note": "Double shot as standard. Oat, almond or soy milk at no extra cost.", "image": None, "items": [
    it("Espresso", "Our house blend, chocolatey and smooth.", "140", "vegan"),
    it("Cappuccino", "Espresso with steamed milk and a thick foam.", "200", allergens="dairy", variants=[{"label": "Regular", "price": "200"}, {"label": "Large", "price": "240"}]),
    it("Flat white", "Double ristretto, silky milk.", "220", allergens="dairy"),
    it("Cold brew", "Steeped for 18 hours, served over ice.", "240", "vegan"),
    it("Pour-over", "A single-origin coffee of the week, brewed by hand.", "280", "vegan")]},
  {"name": "Tea & more", "note": "", "image": None, "items": [
    it("Masala chai", "Brewed with ginger, cardamom and milk.", "120", allergens="dairy"),
    it("Matcha latte", "Ceremonial-grade matcha with your choice of milk.", "260", allergens="dairy"),
    it("Hot chocolate", "Dark chocolate melted into steamed milk.", "230", allergens="dairy")]},
  {"name": "Breakfast", "note": "Served all day.", "image": None, "items": [
    it("Avocado toast", "Sourdough, smashed avocado, chilli, lime and seeds.", "360", "vegan", "gluten"),
    it("Eggs your way", "Two eggs scrambled, fried or poached, on toast.", "320", "egg", "egg, gluten, dairy"),
    it("Granola bowl", "House granola, yoghurt, fruit and honey.", "300", allergens="dairy, nuts")]},
  {"name": "Sandwiches", "note": "", "image": None, "items": [
    it("Grilled paneer sandwich", "Spiced paneer, peppers and mint mayo on sourdough.", "340", allergens="dairy, gluten"),
    it("Chicken pesto sandwich", "Roast chicken, basil pesto and tomato on ciabatta.", "380", "nonveg", "gluten, nuts, dairy")]},
  {"name": "Bakes & desserts", "note": "Baked every morning: when they're gone, they're gone.", "image": None, "items": [
    it("Butter croissant", "Flaky, golden and buttery.", "160", allergens="dairy, gluten"),
    it("Almond croissant", "Filled with almond cream.", "190", allergens="dairy, gluten, nuts"),
    it("Banana bread", "A thick slice, warmed with butter.", "170", allergens="dairy, gluten, egg"),
    it("Chocolate brownie", "Dark, fudgy, a little sea salt.", "180", allergens="dairy, gluten, egg")]}])
c["offers"]["items"] = [
  {"title": "Breakfast combo", "body": "Any breakfast plate with a regular coffee or chai.", "when": "Every day, until 11 am", "price": "₹399", "code": "", "image": None},
  {"title": "Loyalty card", "body": "Your tenth coffee is on us. Ask for a card at the counter.", "when": "Every day", "price": "Free coffee", "code": "", "image": None}]
c["chef"].update(title="Behind the counter", members=[
  {"name": "Meera Kulkarni", "role": "Owner & head barista", "bio": "Tastes every new roast before it goes into the grinder.", "photo": None},
  {"name": "Arjun Kulkarni", "role": "Baker", "bio": "Starts the ovens at 5 am so the croissants are warm when you arrive.", "photo": None}])
c["events"].update(title="Book the café", lede="Small birthdays, workshops and office breakfasts, at the café or delivered.", items=[
  {"icon": "people", "title": "Private mornings", "body": "Have the café to yourselves before we open, for up to 25 guests."},
  {"icon": "cake", "title": "Cakes to order", "body": "Celebration cakes and dessert boxes, with two days' notice."},
  {"icon": "truck", "title": "Office breakfasts", "body": "Coffee, bakes and breakfast boxes for 10 to 100 people."}], button="Plan an event", type="Event")
c["testimonials"]["items"] = [
  {"quote": "The best flat white in town, and the almond croissant is worth getting up early for.", "name": "Rhea Menon", "role": "", "company": "", "rating": "5"},
  {"quote": "My favourite place to work in the mornings. Good Wi-Fi, kind people, great coffee.", "name": "Vikram Joshi", "role": "", "company": "", "rating": "5"},
  {"quote": "Ordered breakfast boxes for our team of 30. Everything arrived warm and on time.", "name": "Sana Sheikh", "role": "", "company": "", "rating": "5"}]
c["reserve"].update(title="Reserve a table", lede="For groups and busy weekend mornings. We'll confirm by phone or message.", note="For more than 8 guests, please call us.")
c["faq"]["items"] = [
  {"q": "Do you have plant-based milk?", "a": "Yes: oat, almond and soy, at no extra cost."},
  {"q": "Can I work from the café?", "a": "Of course. There's free Wi-Fi and plug points; on weekend mornings we may ask laptops to share tables."},
  {"q": "Are your bakes made in house?", "a": "Yes, every morning. Vegan and gluten-free options change daily: ask at the counter."},
  {"q": "Do you deliver?", "a": "Yes, within 5 km: order on this site for delivery or pickup."}]
c["cta"].update(title="Coffee's on.", body="Order ahead for pickup, or come in and stay a while.", button="Order now", target="ordering")
c["footer"]["text"] = "Good coffee, slow mornings. Open every day from 7 am."
c["contact"]["parking"] = "Street parking nearby"
for d in c["hours"]["days"]:
  d.update(closed=False, open="07:00", close="22:00", open2="", close2="")
c["hours"]["note"] = "The kitchen stops taking food orders 30 minutes before closing."
c["seo"].update(title="Picaffectz Café · Coffee, bakes & all-day breakfast", description="Freshly roasted coffee, bakes from 7 am and breakfast all day. Order online for pickup or delivery.")
c["ordering"] = {**(c.get("ordering") or {}), "on": True, "inNav": True, "onMenu": True, "label": "Order now", "modes": {"delivery": True, "pickup": True, "dinein": True}}
# a café doesn't need the press logos; the rest stays as the restaurant's
for s in c["sections"]:
  if s["id"] == "press": s["show"] = False
  if s["id"] == "specials": s["label"] = "Favourites"
  if s["id"] == "chef": s["label"] = "Our team"
  if s["id"] == "events": s["label"] = "Book the café"
os.makedirs(os.path.dirname(out_path), exist_ok=True)
json.dump(c, open(out_path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
open(out_path, "a").write("\n")
print("wrote", out_path)
