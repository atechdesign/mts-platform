export interface ShareholderData {
  country: string;
  share_percent: string | number;
}

export interface FormData {
  investment_form: string;
  investment_value_currency: string;
  investment_value: string;
  business_type: string;
  shareholders: ShareholderData[];
  registered_capital_currency: string;
  registered_capital: string;
  investment_permit_number: string;
  investment_permit_date: string | Date;
  valid_period: string | Date;
}

export interface ConcessionProjectData {
  contract_project_number: string;
  contract_project_name: string;
  mineral_type: string;
  contract_area: string;
  project_start_date: string | Date;
  project_end_date: string | Date;
  project_location: string;
  location_details: number[][];
}

export interface MiningAreaData {
  mining_area_name: string;
  mining_area_type: string;
  mining_area_location: string;
  mining_area_position: string;
  mining_area_size: string;
  mineral_volume: string;
  ownership_type: string;
  related_documents: string[];
}
