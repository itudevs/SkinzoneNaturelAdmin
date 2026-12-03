import { api } from "layouts/authentication/apiClient";
import { getAuthToken } from "layouts/authentication/authService";

export interface ExpenditureDto {
  id: number;
  name: string;
  quantity: number;
  price: number;
  category: ExpenseCategory;
  date: string;
}

export type ExpenseCategory =
  | "SALARIESANDWAGES"
  | "RENTANDUTILITIES"
  | "TRANSPORTATION"
  | "MARKETINGANDADVERTISING"
  | "EQUIPMENTANDMAINTENANCE"
  | "SOFTWAREANDSUBSCRIPTIONS"
  | "OPERATIONALEXPENSES"
  | "OTHEREXPENSES";

export type AddExpenditureDto = Omit<ExpenditureDto, "id">;

export const getExpenditures = async (): Promise<ExpenditureDto[]> => {
  const token = await getAuthToken();
  const expenditures = await api.get<ExpenditureDto[] | null>("/expense/get", token);

  if (expenditures == null) {
    return [];
  }

  if (!Array.isArray(expenditures)) {
    throw new Error("The expenditures response was not a list.");
  }

  if (expenditures.some((expenditure) => !expenditure || !Number.isInteger(expenditure.id))) {
    throw new Error("The expenditures response contained an item without a valid ID.");
  }

  return expenditures;
};

export const saveExpenditure = async (expenditure: AddExpenditureDto): Promise<void> => {
  const token = await getAuthToken();
  await api.post<void, AddExpenditureDto>("/expense/save", expenditure, token);
};

export const deleteExpenditure = async (expenseId: number): Promise<void> => {
  const token = await getAuthToken();
  await api.post<void, undefined>(
    `/expense/delete/${encodeURIComponent(expenseId)}`,
    undefined,
    token
  );
};
