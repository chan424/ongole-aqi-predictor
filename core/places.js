/** Places offered in the apps. Coordinates are city centres. */
export const PLACES = Object.freeze([
  { id: 'hyderabad', name: 'Hyderabad', lat: 17.385, lon: 78.4867 },
  { id: 'ongole', name: 'Ongole', lat: 15.5057, lon: 80.0499 },
  { id: 'vijayawada', name: 'Vijayawada', lat: 16.5062, lon: 80.648 },
  { id: 'visakhapatnam', name: 'Visakhapatnam', lat: 17.6868, lon: 83.2185 },
  { id: 'chennai', name: 'Chennai', lat: 13.0827, lon: 80.2707 },
  { id: 'bengaluru', name: 'Bengaluru', lat: 12.9716, lon: 77.5946 },
  { id: 'mumbai', name: 'Mumbai', lat: 19.076, lon: 72.8777 },
  { id: 'kolkata', name: 'Kolkata', lat: 22.5726, lon: 88.3639 },
  { id: 'delhi', name: 'Delhi', lat: 28.6139, lon: 77.209 },
]);
export const placeById = (id) => PLACES.find((p) => p.id === id) || PLACES[0];
