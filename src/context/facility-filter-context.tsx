'use client';

import { createContext, useContext } from 'react';

export interface FacilityFilterContextValue {
  selectedFacilityId: string;
  setSelectedFacilityId: (facilityId: string) => void;
  highlightedMedicineId: string | null;
  setHighlightedMedicineId: (medicineId: string | null) => void;
}

const FacilityFilterContext = createContext<FacilityFilterContextValue>({
  selectedFacilityId: 'all',
  setSelectedFacilityId: () => {},
  highlightedMedicineId: null,
  setHighlightedMedicineId: () => {},
});

export function FacilityFilterProvider({
  value,
  children,
}: {
  value: FacilityFilterContextValue;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <FacilityFilterContext.Provider value={value}>
      {children}
    </FacilityFilterContext.Provider>
  );
}

export function useFacilityFilter(): FacilityFilterContextValue {
  return useContext(FacilityFilterContext);
}
