/** Store and serviceable delivery pincode types observed in #storeSelect / /api/pincode.php */
export interface Store {
  readonly id: number;
  readonly name: string;
  readonly pincodes: readonly string[];
  readonly slug?: string;
  readonly city?: string;
  readonly state?: string;
  readonly address?: string;
  readonly hasServiceablePincodes?: boolean;
}

export interface PincodeChangeResult {
  readonly success: boolean;
  readonly message: string;
  readonly storeId?: number;
  readonly pincode?: string;
}

export interface StoreState {
  readonly selectedStoreId: number | null;
  readonly selectedPincode: string | null;
  readonly stores: readonly Store[];
}
