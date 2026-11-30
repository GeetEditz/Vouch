/** Indian cities as `Canonical|alias|alias`. Matching is case-insensitive. */
const TABLE = `
Bengaluru|bangalore|bengalooru|blr
Gurugram|gurgaon|ggn
Mumbai|bombay
Navi Mumbai|new bombay
Thane
Pune|poona
Hyderabad|hyd|secunderabad
Chennai|madras
Delhi|new delhi
Noida
Greater Noida
Ghaziabad
Faridabad
Kolkata|calcutta
Ahmedabad
Gandhinagar
Vadodara|baroda
Surat
Rajkot
Jaipur
Udaipur
Jodhpur
Indore
Bhopal
Nagpur
Nashik
Aurangabad
Kochi|cochin|ernakulam
Thiruvananthapuram|trivandrum
Kozhikode|calicut
Coimbatore
Madurai
Tiruchirappalli|trichy
Mysuru|mysore
Mangaluru|mangalore
Hubballi|hubli
Visakhapatnam|vizag|vishakhapatnam
Vijayawada
Warangal
Bhubaneswar
Patna
Ranchi
Raipur
Lucknow
Kanpur
Varanasi
Agra
Chandigarh
Mohali
Panchkula
Ludhiana
Amritsar
Dehradun
Guwahati
Goa|panaji|panjim
`;

export const CITIES = TABLE.trim()
  .split("\n")
  .map((line) => {
    const [name, ...aliases] = line.split("|") as [string, ...string[]];
    return { name, aliases };
  });

/** Region names that stand for several cities. */
export const REGIONS: Record<string, string[]> = {
  "delhi ncr": ["Delhi", "Noida", "Greater Noida", "Gurugram", "Ghaziabad", "Faridabad"],
  ncr: ["Delhi", "Noida", "Greater Noida", "Gurugram", "Ghaziabad", "Faridabad"],
};

/** Cities close enough that a preference for one accepts the other. */
export const NEIGHBOURS: [string, string][] = [
  ["Mumbai", "Navi Mumbai"],
  ["Mumbai", "Thane"],
  ["Chandigarh", "Mohali"],
  ["Chandigarh", "Panchkula"],
  ["Noida", "Greater Noida"],
];

export const ANYWHERE_PATTERNS = [/\bpan[\s-]*india\b/i, /\banywhere in india\b/i, /\bacross india\b/i];

export const REMOTE_PATTERN = /\b(remote|work from home|wfh|telecommute|work from anywhere|distributed)\b/i;

/** "Remote (US only)" and similar: remote, but not open to someone in India. */
export const FOREIGN_REMOTE_PATTERN =
  /\b(us|usa|u\.s\.|united states|uk|united kingdom|europe|eu|canada|australia|emea|latam|americas|germany|singapore|philippines)\b/i;

/** A location naming an Indian state is in India even when no city is given. */
export const INDIAN_STATES = /\b(andhra pradesh|assam|bihar|chhattisgarh|goa|gujarat|haryana|himachal pradesh|jharkhand|karnataka|kerala|madhya pradesh|maharashtra|odisha|punjab|rajasthan|tamil ?nadu|telangana|uttar pradesh|uttarakhand|west bengal)\b/i;
