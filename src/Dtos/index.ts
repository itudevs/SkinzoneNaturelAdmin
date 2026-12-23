export interface RegisterUserDto {
  Uid: string;
  Email: string;
  Name: string;
  Surname: string;
  ContactNumber: string;
}

export interface LoginUserDto {
  Email: string;
  Name: string;
  Surname: string;
  ContactNumber: string;
  Role: string;
}

export interface UserDto {
  id: number;
  Email: string;
  Name: string;
  Surname: string;
  ContactNumber: string;
  Role: string;
  Active: boolean | null;
}

export interface SaleListDto {
  fullName: string;
  email: string;
  total: number;
  date: string;
  time: string;
}

export interface ProductListDto {
  id: number;
  name: string;
  price: number;
  quantity: number;
}

export interface SaleDto {
  saleTotal: number;
  products: number[];
  treatments: number[];
  productQuantity: number[];
  client: {
    name: string;
    surname: string;
    phone: string;
    email: string;
    address: string;
  };
}

export interface TreatmentSalesByCategoryDto {
  [category: string]: number;
}

export interface ProductSalesByCategoryDto {
  [category: string]: number;
}

export interface TreatmentCategoryDto {
  treatmentCategory: string;
  numberOfTreatments: number;
}

export interface TreatmentUndetailedDto {
  id: number;
  name: string;
  retailPrice: number;
}

export interface TreatmentDto {
  name: string;
  category: string;
  retailPrice: number;
  discount: number;
  numberOfPeopleTreated: number;
}
