export interface FleetCar {
  id: string;
  name: string;
  type: string;
  transmission: string;
  fuel: string;
  seats: number;
}

// Keep in sync with listed (non-subscribed) cars in src/data/cars.ts
export const FLEET_CARS: FleetCar[] = [
  { id: '1', name: 'Safari 23', type: 'SUV', transmission: 'Automatic', fuel: 'Diesel', seats: 7 },
  { id: '2', name: 'DL Crysta', type: 'SUV', transmission: 'Automatic', fuel: 'Diesel', seats: 7 },
  { id: '3', name: '26 Ertiga', type: 'SUV', transmission: 'Manual', fuel: 'Petrol', seats: 7 },
  { id: '4', name: 'Grey Duster', type: 'SUV', transmission: 'Automatic', fuel: 'Diesel', seats: 5 },
  { id: '5', name: 'Silver Duster', type: 'SUV', transmission: 'Automatic', fuel: 'Diesel', seats: 5 },
  { id: '8', name: 'Black Ciaz', type: 'Sedan', transmission: 'Manual', fuel: 'Petrol', seats: 5 },
  { id: '9', name: 'White Swift', type: 'Hatchback', transmission: 'Manual', fuel: 'Petrol', seats: 5 },
  { id: '10', name: 'Baleno 2026', type: 'Hatchback', transmission: 'Manual', fuel: 'Petrol', seats: 5 },
  { id: '11', name: 'Blue Ciaz', type: 'Sedan', transmission: 'Manual', fuel: 'Petrol', seats: 5 },
  { id: '12', name: 'Baleno Auto', type: 'Hatchback', transmission: 'Automatic', fuel: 'Petrol', seats: 5 },
  { id: '15', name: 'Tata Punch', type: 'Hatchback', transmission: 'Manual', fuel: 'Petrol', seats: 5 },
  { id: '16', name: 'White Baleno', type: 'Hatchback', transmission: 'Manual', fuel: 'Petrol', seats: 5 },
  { id: '17', name: 'Citroen Aircross C3', type: 'SUV', transmission: 'Manual', fuel: 'Petrol', seats: 5 },
  { id: '18', name: 'Thar', type: 'SUV', transmission: 'Manual', fuel: 'Diesel', seats: 4 },
  { id: '19', name: 'Nexon 26', type: 'SUV', transmission: 'Manual', fuel: 'Diesel', seats: 5 },
];
