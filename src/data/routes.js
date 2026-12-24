/** Cities used for popular-route landing pages and the home page shortcuts. */
export const CITIES = {
  delhi: { name: 'Delhi', state: 'Delhi', lat: 28.6139, lon: 77.209 },
  mumbai: { name: 'Mumbai', state: 'Maharashtra', lat: 19.076, lon: 72.8777 },
  jaipur: { name: 'Jaipur', state: 'Rajasthan', lat: 26.9124, lon: 75.7873 },
  bengaluru: { name: 'Bengaluru', state: 'Karnataka', lat: 12.9716, lon: 77.5946 },
  chennai: { name: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lon: 80.2707 },
  hyderabad: { name: 'Hyderabad', state: 'Telangana', lat: 17.385, lon: 78.4867 },
  kolkata: { name: 'Kolkata', state: 'West Bengal', lat: 22.5726, lon: 88.3639 },
  pune: { name: 'Pune', state: 'Maharashtra', lat: 18.5204, lon: 73.8567 },
  ahmedabad: { name: 'Ahmedabad', state: 'Gujarat', lat: 23.0225, lon: 72.5714 },
  goa: { name: 'Goa', state: 'Goa', lat: 15.4909, lon: 73.8278 },
  chandigarh: { name: 'Chandigarh', state: 'Chandigarh', lat: 30.7333, lon: 76.7794 },
  lucknow: { name: 'Lucknow', state: 'Uttar Pradesh', lat: 26.8467, lon: 80.9462 },
  agra: { name: 'Agra', state: 'Uttar Pradesh', lat: 27.1767, lon: 78.0081 },
  meerut: { name: 'Meerut', state: 'Uttar Pradesh', lat: 28.9845, lon: 77.7064 },
  muradnagar: { name: 'Muradnagar', state: 'Uttar Pradesh', lat: 28.7807, lon: 77.4986 },
  gurugram: { name: 'Gurugram', state: 'Haryana', lat: 28.4601, lon: 77.0263 },
  dehradun: { name: 'Dehradun', state: 'Uttarakhand', lat: 30.3165, lon: 78.0322 },
  kochi: { name: 'Kochi', state: 'Kerala', lat: 9.9312, lon: 76.2673 },
};

export const POPULAR_ROUTES = [
  ['delhi', 'jaipur'],
  ['delhi', 'agra'],
  ['delhi', 'chandigarh'],
  ['delhi', 'lucknow'],
  ['delhi', 'mumbai'],
  ['mumbai', 'pune'],
  ['mumbai', 'goa'],
  ['mumbai', 'ahmedabad'],
  ['bengaluru', 'chennai'],
  ['bengaluru', 'hyderabad'],
  ['bengaluru', 'kochi'],
  ['kolkata', 'delhi'],
  ['meerut', 'delhi'],
  ['meerut', 'muradnagar'],
  ['gurugram', 'delhi'],
  ['meerut', 'dehradun'],
];

export const routeSlug = (a, b) => `${a}-to-${b}`;

export function placeOf(key) {
  const c = CITIES[key];
  return { lat: c.lat, lon: c.lon, label: `${c.name}, ${c.state}, India` };
}
