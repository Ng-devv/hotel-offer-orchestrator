import type { SupplierHotel } from '../domain/hotel';

export const supplierAHotels: Readonly<Record<string, readonly SupplierHotel[]>> = {
  delhi: [
    { hotelId: 'a-del-001', name: 'Holtin', price: 7200, city: 'delhi', commissionPct: 12 },
    { hotelId: 'a-del-002', name: 'Radison', price: 8400, city: 'delhi', commissionPct: 10 },
    { hotelId: 'a-del-003', name: 'Taj Palace', price: 14500, city: 'delhi', commissionPct: 15 },
    { hotelId: 'a-del-004', name: 'Leela Inn', price: 12800, city: 'delhi', commissionPct: 14 },
    { hotelId: 'a-del-005', name: 'The Imperial', price: 16000, city: 'delhi', commissionPct: 11 },
    { hotelId: 'a-del-006', name: 'Park Plaza', price: 6800, city: 'delhi', commissionPct: 9 },
  ],
  mumbai: [
    { hotelId: 'a-mum-001', name: 'Marine View', price: 9100, city: 'mumbai', commissionPct: 10 },
    { hotelId: 'a-mum-002', name: 'Gateway Suites', price: 11200, city: 'mumbai', commissionPct: 13 },
  ],
};

export const supplierBHotels: Readonly<Record<string, readonly SupplierHotel[]>> = {
  delhi: [
    { hotelId: 'b-del-001', name: 'Holtin', price: 7600, city: 'delhi', commissionPct: 11 },
    { hotelId: 'b-del-002', name: 'Radison', price: 8100, city: 'delhi', commissionPct: 12 },
    { hotelId: 'b-del-003', name: 'Taj Palace', price: 15100, city: 'delhi', commissionPct: 13 },
    { hotelId: 'b-del-004', name: 'Leela Inn', price: 12200, city: 'delhi', commissionPct: 16 },
    { hotelId: 'b-del-005', name: 'The Grand', price: 9700, city: 'delhi', commissionPct: 10 },
    { hotelId: 'b-del-006', name: 'City Center Hotel', price: 5900, city: 'delhi', commissionPct: 8 },
  ],
  mumbai: [
    { hotelId: 'b-mum-001', name: 'Marine View', price: 9500, city: 'mumbai', commissionPct: 12 },
    { hotelId: 'b-mum-002', name: 'Harbour Grand', price: 13400, city: 'mumbai', commissionPct: 14 },
  ],
};
