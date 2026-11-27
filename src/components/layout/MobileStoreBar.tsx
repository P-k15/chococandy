import type { Store } from '@/types';

interface MobileStoreBarProps {
  readonly stores: readonly Store[];
  readonly selectedStoreId: string;
  readonly onStoreChange: (storeId: string) => void;
}

/** Full-width dark store selector strip rendered below MobileAppBar at <= 768px */
export function MobileStoreBar({
  stores,
  selectedStoreId,
  onStoreChange,
}: MobileStoreBarProps) {
  return (
    <div className="mobile-store-bar">
      <select
        id="mobileStoreSelect"
        className="store-select"
        aria-label="Select store on mobile"
        value={selectedStoreId}
        onChange={(event) => onStoreChange(event.target.value)}
      >
        <option value="">Select Store</option>
        {stores.map((store) => (
          <option
            key={store.id}
            value={String(store.id)}
            data-pincodes={store.pincodes.join(', ')}
          >
            {store.name}
          </option>
        ))}
      </select>
    </div>
  );
}
