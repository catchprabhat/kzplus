import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Car, Calendar as CalendarIcon, X, Clock, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Booking, CalendarDay } from '../types';
import { listedCars } from '../data/cars';
import type { Car as FleetCar } from '../types';

interface LatestTripDates {
  startDate: string;
  endDate: string;
  tripAction: string;
  timestamp: string;
  vehicleNumber: string;
  kmsReading: string;
  fastTagBalance: string;
  fuelLevel: string;
}

interface CalendarProps {
  bookings: Booking[];
  tripDatesMap?: Map<string, LatestTripDates>;
}

const normalizeName = (value: string) =>
  value.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9]/g, '');

const findListedCar = (booking: Booking): FleetCar | undefined =>
  listedCars.find((car) => car.id === booking.carId) ||
  listedCars.find((car) => normalizeName(car.name) === normalizeName(booking.carName || '')) ||
  listedCars.find((car) => {
    const listed = normalizeName(car.name);
    const booked = normalizeName(booking.carName || '');
    return listed.includes(booked) || booked.includes(listed);
  });

const SEAT_CATEGORIES = Array.from(new Set(listedCars.map((car) => car.seats))).sort(
  (a, b) => a - b
);

const getIstToday = () => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date());
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: value('year'), month: value('month'), day: value('day') };
};

const isPastCalendarDate = (date: Date) => {
  const today = getIstToday();
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  if (year !== today.year) return year < today.year;
  if (month !== today.month) return month < today.month;
  return day < today.day;
};

const isTodayCalendarDate = (date: Date) => {
  const today = getIstToday();
  return (
    date.getFullYear() === today.year &&
    date.getMonth() + 1 === today.month &&
    date.getDate() === today.day
  );
};

export const Calendar: React.FC<CalendarProps> = ({ bookings, tripDatesMap }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedBookings, setSelectedBookings] = useState<Booking[]>([]);
  const [showModal, setShowModal] = useState(false);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const getDaysInMonth = (date: Date): CalendarDay[] => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days: CalendarDay[] = [];

    // Add days from previous month
    const prevMonth = new Date(year, month - 1, 0);
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const dayDate = new Date(year, month - 1, prevMonth.getDate() - i);
      days.push({
        date: dayDate,
        isCurrentMonth: false,
        bookings: getBookingsForDate(dayDate)
      });
    }

    // Add days of current month
    for (let day = 1; day <= daysInMonth; day++) {
      const dayDate = new Date(year, month, day);
      days.push({
        date: dayDate,
        isCurrentMonth: true,
        bookings: getBookingsForDate(dayDate)
      });
    }

    // Add days from next month to complete the grid
    const remainingDays = 42 - days.length; // 6 rows × 7 days
    for (let day = 1; day <= remainingDays; day++) {
      const dayDate = new Date(year, month + 1, day);
      days.push({
        date: dayDate,
        isCurrentMonth: false,
        bookings: getBookingsForDate(dayDate)
      });
    }

    return days;
  };

  const getBookingsForDate = (date: Date): Booking[] => {
    return bookings.filter(booking => {
      if (booking.status === 'deleted' || booking.status === 'cancelled') {
        return false;
      }
      
      // Check if there are extended trip dates from Google Sheets
      const tripData = tripDatesMap?.get(booking.id);
      let bookingStart: Date;
      let bookingEnd: Date;
      
      if (tripData && tripData.startDate && tripData.endDate) {
        // Use extended dates from Google Sheets
        bookingStart = new Date(tripData.startDate);
        bookingEnd = new Date(tripData.endDate);
      } else {
        // Fall back to original booking dates from database
        bookingStart = new Date(booking.pickupDate);
        bookingEnd = new Date(booking.dropDate);
      }
      
      // Normalize all dates to start of day for comparison
      const targetDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      const startDate = new Date(bookingStart.getFullYear(), bookingStart.getMonth(), bookingStart.getDate());
      const endDate = new Date(bookingEnd.getFullYear(), bookingEnd.getMonth(), bookingEnd.getDate());
      
      // Check if the date falls within the booking period (inclusive)
      return targetDate >= startDate && targetDate <= endDate;
    });
  };

  const isPickupDate = (date: Date, booking: Booking): boolean => {
    const tripData = tripDatesMap?.get(booking.id);
    let pickupDate: Date;
    
    if (tripData && tripData.startDate) {
      pickupDate = new Date(tripData.startDate);
    } else {
      pickupDate = new Date(booking.pickupDate);
    }
    
    const targetDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const startDate = new Date(pickupDate.getFullYear(), pickupDate.getMonth(), pickupDate.getDate());
    return targetDate.getTime() === startDate.getTime();
  };

  const isDropDate = (date: Date, booking: Booking): boolean => {
    const tripData = tripDatesMap?.get(booking.id);
    let dropDate: Date;
    
    if (tripData && tripData.endDate) {
      dropDate = new Date(tripData.endDate);
    } else {
      dropDate = new Date(booking.dropDate);
    }
    
    const targetDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const endDate = new Date(dropDate.getFullYear(), dropDate.getMonth(), dropDate.getDate());
    return targetDate.getTime() === endDate.getTime();
  };

  const formatDateTime = (dateInput: string | Date) => {
    const date = new Date(dateInput);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const getBookingColor = (booking: Booking): string => {
    // Color coding based on vehicle type and seats
    if (booking.carType === 'Electric') {
      return 'bg-green-100 dark:bg-green-800 text-green-800 dark:text-green-200 border-green-200 dark:border-green-600';
    } else if (booking.carSeats === 7) {
      return 'bg-red-100 dark:bg-red-800 text-red-800 dark:text-red-200 border-red-200 dark:border-red-600';
    } else if (booking.carSeats === 5) {
      return 'bg-blue-100 dark:bg-blue-800 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-600';
    } else {
      return 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-gray-600';
    }
  };

  const getPickupDropColor = (booking: Booking, isPickup: boolean, isDrop: boolean): string => {
    const seats = getCarSeats(booking.carName, booking.carId, booking.carSeats);
    
    if (isPickup && isDrop) {
      // Same day pickup and drop - use purple
      return 'bg-purple-100 dark:bg-purple-800 text-purple-800 dark:text-purple-200 border-purple-200 dark:border-purple-600';
    } else if (isPickup) {
      // Pickup day - use darker shade
      if (booking.carType === 'Electric') {
        return 'bg-green-200 dark:bg-green-700 text-green-900 dark:text-green-100 border-green-300 dark:border-green-500';
      } else if (seats === 7) {
        return 'bg-red-200 dark:bg-red-700 text-red-900 dark:text-red-100 border-red-300 dark:border-red-500';
      } else if (seats === 5) {
        return 'bg-blue-200 dark:bg-blue-700 text-blue-900 dark:text-blue-100 border-blue-300 dark:border-blue-500';
      }
    } else if (isDrop) {
      // Drop day - use lighter shade with different pattern
      if (booking.carType === 'Electric') {
        return 'bg-green-50 dark:bg-green-900 text-green-700 dark:text-green-300 border-green-300 dark:border-green-600';
      } else if (seats === 7) {
        return 'bg-red-50 dark:bg-red-900 text-red-700 dark:text-red-300 border-red-300 dark:border-red-600';
      } else if (seats === 5) {
        return 'bg-blue-50 dark:bg-blue-900 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-600';
      }
    }
    
    return getCarBarColor(booking); // Use the new function as fallback
  };

  const navigateMonth = (direction: 'prev' | 'next') => {
    const newDate = new Date(currentDate);
    if (direction === 'prev') {
      newDate.setMonth(currentDate.getMonth() - 1);
    } else {
      newDate.setMonth(currentDate.getMonth() + 1);
    }
    setCurrentDate(newDate);
  };

  const days = getDaysInMonth(currentDate);

  // Add this function INSIDE the component, before the return statement
  // Add a shared helper function at the top level
  const getCarSeats = (carName: string, carId?: string, fallbackSeats?: number): number => {
    const listed = listedCars.find(
      (car) =>
        (carId && car.id === carId) ||
        normalizeName(car.name) === normalizeName(carName || '')
    );
    return listed?.seats || fallbackSeats || 5;
  };

  const getDayFleet = (dayBookings: Booking[]) => {
    const bookedIds = new Set<string>();
    const bookingByCarId = new Map<string, Booking>();

    dayBookings.forEach((booking) => {
      const listed = findListedCar(booking);
      if (listed) {
        bookedIds.add(listed.id);
        bookingByCarId.set(listed.id, booking);
      }
    });

    const bookedCars = listedCars.filter((car) => bookedIds.has(car.id));
    const availableCars = listedCars.filter((car) => !bookedIds.has(car.id));
    const unmatchedBookings = dayBookings.filter((booking) => !findListedCar(booking));
    const seatStats = SEAT_CATEGORIES.map((seats) => ({
      seats,
      booked: bookedCars.filter((car) => car.seats === seats).length,
      available: availableCars.filter((car) => car.seats === seats).length,
    }));

    return { bookedCars, availableCars, bookingByCarId, unmatchedBookings, seatStats };
  };

  // Remove or modify the getDateBackgroundColor function to always return neutral background
  const getDateBackgroundColor = (dayBookings: Booking[]): string => {
    // Always return empty string to keep normal cell background
    return '';
  };

  // Add a new function to get individual car bar colors
  const getSeatDotClass = (seats: number): string => {
    if (seats === 5) return 'bg-blue-500';
    if (seats === 7) return 'bg-orange-500';
    return 'bg-slate-400';
  };

  const getDurationDotClass = (sameDay: boolean): string =>
    sameDay
      ? 'bg-black dark:bg-white'
      : 'bg-purple-500';

  const isSameDayTrip = (booking: Booking): boolean => {
    const { pickup, drop } = getDisplayDates(booking);
    return pickup.toDateString() === drop.toDateString();
  };

  const getCarBarColor = (booking: Booking): string => {
    const seats = getCarSeats(booking.carName, booking.carId, booking.carSeats);
    
    // Color coding based on vehicle type and seats for individual bars
    if (booking.carType === 'Electric') {
      return 'bg-green-100 dark:bg-green-800 text-green-800 dark:text-green-200 border-green-200 dark:border-green-600';
    } else if (seats === 7) {
      return 'bg-red-100 dark:bg-red-800 text-red-800 dark:text-red-200 border-red-200 dark:border-red-600';
    } else if (seats === 5) {
      return 'bg-blue-100 dark:bg-blue-800 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-600';
    } else {
      return 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-gray-600';
    }
  };

  const handleDateClick = (day: CalendarDay) => {
    setSelectedDate(day.date);
    setSelectedBookings(day.bookings);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setSelectedDate(null);
    setSelectedBookings([]);
  };

  const formatDateForModal = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatTimeRange = (booking: Booking) => {
    const tripData = tripDatesMap?.get(booking.id);
    let pickup: Date;
    let drop: Date;
    
    if (tripData && tripData.startDate && tripData.endDate) {
      pickup = new Date(tripData.startDate);
      drop = new Date(tripData.endDate);
    } else {
      pickup = new Date(booking.pickupDate);
      drop = new Date(booking.dropDate);
    }
    
    return `${pickup.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })} - ${drop.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`;
  };

  const getDisplayDates = (booking: Booking) => {
    const tripData = tripDatesMap?.get(booking.id);
    if (tripData && tripData.startDate && tripData.endDate) {
      return {
        pickup: new Date(tripData.startDate),
        drop: new Date(tripData.endDate),
        isExtended: tripData.tripAction === 'Extend Trip'
      };
    }
    return {
      pickup: new Date(booking.pickupDate),
      drop: new Date(booking.dropDate),
      isExtended: false
    };
  };

  const selectedFleet = selectedDate ? getDayFleet(selectedBookings) : null;

  return (
    <div className="bg-white dark:bg-dark-800 rounded-xl shadow-lg p-3 sm:p-6">
      {/* Responsive header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 sm:mb-6 space-y-3 sm:space-y-0">
        <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white flex items-center">
          <CalendarIcon className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-blue-600 dark:text-blue-400" />
          <span className="hidden sm:inline">Booking Days</span>
          <span className="sm:hidden">Calendar</span>
        </h3>
        <div className="flex items-center space-x-2 sm:space-x-4 w-full sm:w-auto justify-between sm:justify-start">
          <button
            onClick={() => navigateMonth('prev')}
            className="p-1.5 sm:p-2 hover:bg-gray-100 dark:hover:bg-dark-700 rounded-lg transition-colors flex-shrink-0"
          >
            <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5 text-gray-600 dark:text-gray-300" />
          </button>
          <span className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white text-center flex-1 sm:min-w-[200px]">
            <span className="sm:hidden">{monthNames[currentDate.getMonth()].slice(0, 3)} {currentDate.getFullYear()}</span>
            <span className="hidden sm:inline">{monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</span>
          </span>
          <button
            onClick={() => navigateMonth('next')}
            className="p-1.5 sm:p-2 hover:bg-gray-100 dark:hover:bg-dark-700 rounded-lg transition-colors flex-shrink-0"
          >
            <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-gray-600 dark:text-gray-300" />
          </button>
        </div>
      </div>
      {/* Days of week header - responsive */}
      <div className="grid grid-cols-7 gap-0.5 sm:gap-1 mb-2">
        {daysOfWeek.map(day => (
          <div key={day} className="p-1 sm:p-3 text-center text-xs sm:text-sm font-semibold text-gray-600 dark:text-gray-400">
            <span className="sm:hidden">{day.slice(0, 1)}</span>
            <span className="hidden sm:inline">{day}</span>
          </div>
        ))}
      </div>

      {/* Calendar grid - responsive */}
      <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
        {days.map((day, index) => {
          const dateBackgroundColor = getDateBackgroundColor(day.bookings);
          const past = isPastCalendarDate(day.date);
          const isToday = isTodayCalendarDate(day.date);
          const pastChipClass =
            'bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-500 border-gray-400 dark:border-gray-600';
          
          return (
            <div
              key={index}
              onClick={() => handleDateClick(day)}
              aria-disabled={past}
              className={`min-h-[92px] sm:min-h-[360px] p-1 sm:p-2 border overflow-hidden relative transition-all duration-200 ${
                past
                  ? 'bg-gray-300 dark:bg-gray-800 border-gray-400 dark:border-gray-700 cursor-pointer hover:bg-gray-400 dark:hover:bg-gray-700'
                  : `border-gray-100 dark:border-dark-600 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 ${
                      day.isCurrentMonth
                        ? dateBackgroundColor || 'bg-white dark:bg-dark-800'
                        : 'bg-gray-50 dark:bg-dark-700'
                    }`
              } ${
                isToday ? 'ring-2 ring-blue-500 dark:ring-blue-400' : ''
              }`}
            >
              {past && (
                <div
                  aria-hidden
                  className="absolute inset-0 z-20 pointer-events-none"
                  style={{ backgroundColor: 'rgba(180, 180, 180, 0.72)', filter: 'grayscale(1)' }}
                />
              )}
              <div className={`text-xs sm:text-sm mb-1 relative z-30 ${
                past
                  ? 'text-gray-500 dark:text-gray-500'
                  : day.isCurrentMonth
                    ? 'text-gray-900 dark:text-white'
                    : 'text-gray-400 dark:text-gray-500'
              } ${
                isToday ? 'font-bold text-blue-600 dark:text-blue-400' : ''
              }`}>
                {day.date.getDate()}
              </div>

              {(() => {
                const { bookedCars, availableCars, bookingByCarId, unmatchedBookings, seatStats } = getDayFleet(day.bookings);
                return (
                  <>
                    <div className="sm:hidden space-y-0.5 relative z-10">
                      {seatStats.map((stat) => (
                        <div
                          key={stat.seats}
                          className={`text-[10px] leading-tight font-semibold ${
                            past
                              ? 'text-gray-500 dark:text-gray-500'
                              : stat.booked > 0
                                ? 'text-blue-700 dark:text-blue-300'
                                : 'text-gray-600 dark:text-gray-400'
                          }`}
                        >
                          {stat.seats}s {stat.booked}/{stat.available}
                        </div>
                      ))}
                    </div>

                    <div className="hidden sm:block space-y-0.5 relative z-10">
                      {availableCars.map((car) => (
                        <div
                          key={`a-${car.id}`}
                          className={`text-[10px] px-1 py-0.5 rounded flex items-center border ${
                            past
                              ? pastChipClass
                              : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-700'
                          }`}
                          title={`${car.name} available`}
                        >
                          <span className="truncate">{car.name}</span>
                        </div>
                      ))}
                      {bookedCars.map((car) => {
                        const booking = bookingByCarId.get(car.id);
                        if (!booking) return null;
                        const sameDay = isSameDayTrip(booking);
                        return (
                          <div
                            key={`b-${car.id}`}
                            className={`text-[10px] px-1 py-0.5 rounded flex items-center justify-between border ${
                              past
                                ? pastChipClass
                                : 'bg-red-100 dark:bg-red-900/70 text-red-900 dark:text-red-100 border-red-300 dark:border-red-700'
                            }`}
                            title={`${car.name} booked${sameDay ? ' · same day' : ' · multi-day'} · ${car.seats} seater`}
                          >
                            <span className="truncate line-through">{car.name}</span>
                            {!past && (
                              <span className="ml-1 flex items-center gap-0.5 flex-shrink-0">
                                <span className={`w-2 h-2 rounded-full ${getSeatDotClass(car.seats)}`} />
                                <span className={`w-2 h-2 rounded-full ${getDurationDotClass(sameDay)}`} />
                              </span>
                            )}
                          </div>
                        );
                      })}
                      {unmatchedBookings.map((booking, bookingIndex) => {
                        const seats = getCarSeats(booking.carName, booking.carId, booking.carSeats);
                        const sameDay = isSameDayTrip(booking);
                        return (
                          <div
                            key={`u-${booking.id || bookingIndex}`}
                            className={`text-[10px] px-1 py-0.5 rounded flex items-center justify-between border ${
                              past
                                ? pastChipClass
                                : 'bg-red-100 dark:bg-red-900/70 text-red-900 dark:text-red-100 border-red-300 dark:border-red-700'
                            }`}
                            title={`${booking.carName} booked`}
                          >
                            <span className="truncate line-through">{booking.carName}</span>
                            {!past && (
                              <span className="ml-1 flex items-center gap-0.5 flex-shrink-0">
                                <span className={`w-2 h-2 rounded-full ${getSeatDotClass(seats)}`} />
                                <span className={`w-2 h-2 rounded-full ${getDurationDotClass(sameDay)}`} />
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </div>
          );
        })}
      </div>

      {/* Mobile Modal */}
      <AnimatePresence>
        {showModal && selectedDate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
            onClick={closeModal}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 50 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 50 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="bg-white dark:bg-dark-800 rounded-2xl p-6 max-w-lg w-full max-h-[85vh] overflow-y-auto shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                    Bookings Details
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {formatDateForModal(selectedDate)}
                  </p>
                </div>
                <button
                  onClick={closeModal}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-dark-700 rounded-full transition-colors"
                >
                  <X className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <h4 className="text-sm font-bold text-emerald-700 dark:text-emerald-300 mb-3">
                    Available cars ({selectedFleet?.availableCars.length || 0})
                  </h4>
                  <div className="space-y-2">
                    {(selectedFleet?.availableCars || []).map((car) => (
                      <div
                        key={car.id}
                        className="p-3 rounded-xl border-2 border-emerald-200 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-900/20"
                      >
                        <div className="flex items-center">
                          <CheckCircle2 className="w-5 h-5 mr-2 text-emerald-600 dark:text-emerald-300 flex-shrink-0" />
                          <div>
                            <h5 className="font-semibold text-gray-900 dark:text-white">{car.name}</h5>
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                              {car.type} • {car.seats} Seats • {car.transmission}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                    {selectedFleet?.availableCars.length === 0 && (
                      <p className="text-sm text-gray-500 dark:text-gray-400">No cars available on this date.</p>
                    )}
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-red-700 dark:text-red-300 mb-3">
                    Booked cars ({(selectedFleet?.bookedCars.length || 0) + (selectedFleet?.unmatchedBookings.length || 0)})
                  </h4>
                  <div className="space-y-4">
                    {(selectedFleet?.bookedCars || []).map((car, index) => {
                      const booking = selectedFleet?.bookingByCarId.get(car.id);
                      if (!booking) return null;
                      const isPickup = isPickupDate(selectedDate, booking);
                      const isDrop = isDropDate(selectedDate, booking);
                      const sameDay = isSameDayTrip(booking);

                      return (
                        <motion.div
                          key={car.id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.05 }}
                          className="p-4 rounded-xl border-2 bg-red-100 dark:bg-red-900/70 text-red-900 dark:text-red-100 border-red-300 dark:border-red-700"
                        >
                          <div className="flex items-center mb-3">
                            <Car className="w-5 h-5 mr-2 flex-shrink-0" />
                            <div>
                              <h4 className="font-semibold text-base line-through">{car.name}</h4>
                              <p className="text-sm opacity-75">
                                {car.type} • {car.seats} Seats
                              </p>
                            </div>
                            <div className="ml-auto flex items-center gap-2">
                              <span className={`w-3 h-3 rounded-full ${getSeatDotClass(car.seats)}`} title={car.seats === 7 ? '7-seater' : '5-seater'} />
                              <span className={`w-3 h-3 rounded-full ${getDurationDotClass(sameDay)}`} title={sameDay ? 'Same day' : 'More than 1 day'} />
                              {isPickup && isDrop && (
                                <span className="bg-black dark:bg-white text-white dark:text-black px-2 py-1 rounded-full text-xs font-bold">
                                  Same day
                                </span>
                              )}
                              {isPickup && !isDrop && (
                                <span className="bg-purple-100 dark:bg-purple-800 text-purple-800 dark:text-purple-200 px-2 py-1 rounded-full text-xs font-bold">
                                  Pickup Day
                                </span>
                              )}
                              {isDrop && !isPickup && (
                                <span className="bg-purple-100 dark:bg-purple-800 text-purple-800 dark:text-purple-200 px-2 py-1 rounded-full text-xs font-bold">
                                  Drop Day
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="mt-3 pt-3 border-t border-current border-opacity-20">
                            <div className="flex items-center text-sm">
                              <Clock className="w-4 h-4 mr-2 opacity-60" />
                              <div>
                                {(() => {
                                  const { pickup, drop, isExtended } = getDisplayDates(booking);
                                  return (
                                    <>
                                      <p><strong>Pickup:</strong> {formatDateTime(pickup)}</p>
                                      <p><strong>Drop:</strong> {formatDateTime(drop)}</p>
                                      {isExtended && (
                                        <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                                          (Extended trip)
                                        </p>
                                      )}
                                    </>
                                  );
                                })()}
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                    {(selectedFleet?.unmatchedBookings || []).map((booking, index) => {
                      const seats = getCarSeats(booking.carName, booking.carId, booking.carSeats);
                      const sameDay = isSameDayTrip(booking);
                      return (
                        <div
                          key={booking.id || index}
                          className="p-4 rounded-xl border-2 bg-red-100 dark:bg-red-900/70 text-red-900 dark:text-red-100 border-red-300 dark:border-red-700"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="font-semibold text-base line-through">{booking.carName}</h4>
                              <p className="text-sm opacity-75">{booking.carType} • {seats} Seats</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`w-3 h-3 rounded-full ${getSeatDotClass(seats)}`} />
                              <span className={`w-3 h-3 rounded-full ${getDurationDotClass(sameDay)}`} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {(selectedFleet?.bookedCars.length || 0) + (selectedFleet?.unmatchedBookings.length || 0) === 0 && (
                      <p className="text-sm text-gray-500 dark:text-gray-400">No cars booked on this date.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Close Button */}
              <div className="mt-6">
                <button
                  onClick={closeModal}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-xl transition-colors"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Responsive legend */}
      <div className="mt-4 sm:mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-4 text-xs sm:text-sm text-gray-600 dark:text-gray-300">
        <div className="flex items-center sm:hidden">
          <span>Mobile: booked/available, e.g. 5s 3/5</span>
        </div>
        <div className="hidden sm:flex items-center">
          <div className="w-3 h-3 bg-emerald-50 dark:bg-emerald-900 border border-emerald-200 dark:border-emerald-700 rounded mr-2 flex-shrink-0"></div>
          <span>Available car</span>
        </div>
        <div className="hidden sm:flex items-center">
          <div className="w-3 h-3 bg-red-100 dark:bg-red-900 border border-red-300 dark:border-red-700 rounded mr-2 flex-shrink-0"></div>
          <span>Booked (struck through)</span>
        </div>
        <div className="flex items-center">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-500 mr-2 flex-shrink-0"></span>
          <span>Blue dot: 5-seater</span>
        </div>
        <div className="flex items-center">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500 mr-2 flex-shrink-0"></span>
          <span>Orange dot: 7-seater</span>
        </div>
        <div className="flex items-center">
          <span className="w-2.5 h-2.5 rounded-full bg-black dark:bg-white mr-2 flex-shrink-0"></span>
          <span>Black/White dot: same day</span>
        </div>
        <div className="flex items-center">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-500 mr-2 flex-shrink-0"></span>
          <span>Purple dot: more than 1 day</span>
        </div>
      </div>
    </div>
  );
};