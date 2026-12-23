// @ts-nocheck

import { useEffect, useState } from "react";

import Card from "@mui/material/Card";
import CircularProgress from "@mui/material/CircularProgress";
import FormControl from "@mui/material/FormControl";
import Grid from "@mui/material/Grid";
import InputLabel from "@mui/material/InputLabel";
import Link from "@mui/material/Link";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";

import MDBox from "components/MDBox";
import MDAlert from "components/MDAlert";
import MDInput from "components/MDInput";
import MDTypography from "components/MDTypography";

import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import ComplexStatisticsCard from "examples/Cards/StatisticsCards/ComplexStatisticsCard";
import ReportsBarChart from "examples/Charts/BarCharts/ReportsBarChart";
import ReportsLineChart from "examples/Charts/LineCharts/ReportsLineChart";
import DefaultDoughnutChart from "examples/Charts/DoughnutCharts/DefaultDoughnutChart";
import { api } from "layouts/authentication/apiClient";
import { getAuthToken } from "layouts/authentication/authService";
import { ExpenditureDto } from "layouts/expenditures/expenditureApi";

const amount = (expense) => expense.quantity * expense.price;
const MONTH_TREND_LENGTH = 12;

interface DashboardCardsDto {
  totalSales: number;
  monthlySales: number;
  averageDailySales: number;
  highestTreatmentCategory: {
    key: string;
    value: number;
  };
  profit: number;
}

const EMPTY_DASHBOARD_CARDS: DashboardCardsDto = {
  totalSales: 0,
  monthlySales: 0,
  averageDailySales: 0,
  highestTreatmentCategory: { key: "No data", value: 0 },
  profit: 0,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function numberOrZero(value: unknown): number {
  if (value == null) {
    return 0;
  }
  if (!isFiniteNumber(value)) {
    throw new Error("The dashboard card response contained invalid data.");
  }
  return value;
}

function parseDashboardCards(value: unknown): DashboardCardsDto {
  if (
    value == null ||
    (Array.isArray(value) && value.length === 0) ||
    (isRecord(value) && Object.keys(value).length === 0)
  ) {
    return EMPTY_DASHBOARD_CARDS;
  }

  if (!isRecord(value)) {
    throw new Error("The dashboard card response contained invalid data.");
  }

  const totalSales = numberOrZero(value.totalSales);
  const monthlySales = numberOrZero(value.monthlySales);
  const averageDailySales = numberOrZero(value.averageDailySales);
  const profit = numberOrZero(value.profit);

  const highestTreatmentCategory = value.highestTreatmentCategory;
  if (highestTreatmentCategory == null) {
    return {
      totalSales,
      monthlySales,
      averageDailySales,
      highestTreatmentCategory: EMPTY_DASHBOARD_CARDS.highestTreatmentCategory,
      profit,
    };
  }

  if (!isRecord(highestTreatmentCategory)) {
    throw new Error("The dashboard card response contained invalid data.");
  }

  let category = "No data";
  let categorySales = 0;

  if (
    typeof highestTreatmentCategory.key === "string" &&
    (highestTreatmentCategory.value == null || isFiniteNumber(highestTreatmentCategory.value))
  ) {
    category = highestTreatmentCategory.key.trim();
    categorySales = numberOrZero(highestTreatmentCategory.value);
  } else {
    const categoryEntries = Object.entries(highestTreatmentCategory);
    if (categoryEntries.length === 0) {
      return {
        totalSales,
        monthlySales,
        averageDailySales,
        highestTreatmentCategory: EMPTY_DASHBOARD_CARDS.highestTreatmentCategory,
        profit,
      };
    }

    if (
      categoryEntries.length !== 1 ||
      (categoryEntries[0][1] != null && !isFiniteNumber(categoryEntries[0][1]))
    ) {
      throw new Error("The dashboard card response contained invalid data.");
    }

    category = categoryEntries[0][0]
      .trim()
      .replace(/^"(.*)"$/, "$1")
      .trim();
    categorySales = numberOrZero(categoryEntries[0][1]);
  }

  if (!category || categorySales === 0) {
    category = "No data";
  }

  return {
    totalSales,
    monthlySales,
    averageDailySales,
    highestTreatmentCategory: { key: category, value: categorySales },
    profit,
  };
}

function getPast12Months(today = new Date()) {
  return Array.from({ length: MONTH_TREND_LENGTH }, (_, index) => {
    const date = new Date(
      today.getFullYear(),
      today.getMonth() - (MONTH_TREND_LENGTH - 1 - index),
      1
    );
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  });
}

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDateBounds(period, customStart = "", customEnd = "") {
  const today = new Date();
  const end = formatLocalDate(today);
  const startDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  if (period === "Custom") {
    return { start: customStart, end: customEnd };
  }

  if (period === "Today") {
    return { start: end, end };
  }
  if (period === "This Week") {
    startDate.setDate(today.getDate() - today.getDay());
  } else if (period === "This Month") {
    startDate.setDate(1);
  } else if (period === "Last Month") {
    startDate.setMonth(today.getMonth() - 1, 1);
    const lastDay = new Date(today.getFullYear(), today.getMonth(), 0);
    return {
      start: formatLocalDate(startDate),
      end: formatLocalDate(lastDay),
    };
  } else if (period === "This Quarter") {
    startDate.setMonth(Math.floor(today.getMonth() / 3) * 3, 1);
  } else if (period === "This Year") {
    startDate.setMonth(0, 1);
  }

  return { start: formatLocalDate(startDate), end };
}

function Dashboard() {
  const [period, setPeriod] = useState("This Month");
  const [dashboardCards, setDashboardCards] = useState<DashboardCardsDto | null>(null);
  const [isLoadingDashboardCards, setIsLoadingDashboardCards] = useState(true);
  const [dashboardCardsError, setDashboardCardsError] = useState("");
  const [monthlySalesTrend, setMonthlySalesTrend] = useState<number[] | null>(null);
  const [isLoadingSalesTrend, setIsLoadingSalesTrend] = useState(true);
  const [salesTrendError, setSalesTrendError] = useState("");
  const [recentExpenditures, setRecentExpenditures] = useState<ExpenditureDto[]>([]);
  const [isLoadingRecentExpenditures, setIsLoadingRecentExpenditures] = useState(true);
  const [recentExpendituresError, setRecentExpendituresError] = useState("");
  const [treatmentSalesByCategory, setTreatmentSalesByCategory] = useState<
    Array<{ category: string; total: number }>
  >([]);
  const [isLoadingTreatmentSales, setIsLoadingTreatmentSales] = useState(true);
  const [treatmentSalesError, setTreatmentSalesError] = useState("");
  const [treatmentSalesCountByCategory, setTreatmentSalesCountByCategory] = useState<
    Array<{ category: string; count: number }>
  >([]);
  const [isLoadingTreatmentSalesCount, setIsLoadingTreatmentSalesCount] = useState(true);
  const [treatmentSalesCountError, setTreatmentSalesCountError] = useState("");
  const [productSalesCountByCategory, setProductSalesCountByCategory] = useState<
    Array<{ category: string; count: number }>
  >([]);
  const [isLoadingProductSalesCount, setIsLoadingProductSalesCount] = useState(true);
  const [productSalesCountError, setProductSalesCountError] = useState("");
  const today = new Date();
  const [customStart, setCustomStart] = useState(
    formatLocalDate(new Date(today.getFullYear(), today.getMonth(), 1))
  );
  const [customEnd, setCustomEnd] = useState(formatLocalDate(today));
  const bounds = getDateBounds(period, customStart, customEnd);
  const past12Months = getPast12Months();
  const monthlyTrendLabels = past12Months.map((month) =>
    new Intl.DateTimeFormat("en-ZA", { month: "short", year: "numeric" }).format(
      new Date(`${month}-01T00:00:00`)
    )
  );

  useEffect(() => {
    let isMounted = true;

    const loadDashboardCards = async () => {
      setIsLoadingDashboardCards(true);
      setDashboardCardsError("");
      setDashboardCards(null);

      try {
        const token = await getAuthToken();
        const query = new URLSearchParams({
          startDate: bounds.start,
          endDate: bounds.end,
        });
        const response = await api.get<unknown>(`/dashboard/cards?${query.toString()}`, token);

        if (!isMounted) {
          return;
        }

        setDashboardCards(parseDashboardCards(response));
      } catch (error) {
        if (isMounted) {
          setDashboardCardsError(
            error instanceof Error ? error.message : "Could not load dashboard card data."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoadingDashboardCards(false);
        }
      }
    };

    loadDashboardCards();

    return () => {
      isMounted = false;
    };
  }, [bounds.start, bounds.end]);

  useEffect(() => {
    let isMounted = true;

    const loadMonthlySalesTrend = async () => {
      try {
        const token = await getAuthToken();
        const trend = await api.get<number[] | null | undefined>("/dashboard/sales/trend", token);

        if (!isMounted) {
          return;
        }

        if (trend == null || (Array.isArray(trend) && trend.length === 0)) {
          setMonthlySalesTrend([]);
          return;
        }

        if (!Array.isArray(trend) || trend.length !== MONTH_TREND_LENGTH) {
          throw new Error("The monthly sales trend response must contain 12 monthly values.");
        }

        if (trend.some((value) => typeof value !== "number" || !Number.isFinite(value))) {
          throw new Error("The monthly sales trend response contained an invalid value.");
        }

        setMonthlySalesTrend(trend);
      } catch (error) {
        if (isMounted) {
          setSalesTrendError(
            error instanceof Error ? error.message : "Could not load monthly sales data."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoadingSalesTrend(false);
        }
      }
    };

    loadMonthlySalesTrend();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadRecentExpenditures = async () => {
      try {
        const token = await getAuthToken();
        const expenditures = await api.get<ExpenditureDto[] | null | undefined>(
          "/dashboard/recent/expenditures",
          token
        );

        if (!isMounted) {
          return;
        }

        if (expenditures == null) {
          setRecentExpenditures([]);
          return;
        }

        if (
          !Array.isArray(expenditures) ||
          expenditures.some(
            (expenditure) =>
              !expenditure ||
              !Number.isInteger(expenditure.id) ||
              typeof expenditure.name !== "string" ||
              !Number.isFinite(expenditure.quantity) ||
              !Number.isFinite(expenditure.price) ||
              typeof expenditure.category !== "string" ||
              typeof expenditure.date !== "string"
          )
        ) {
          throw new Error("The recent expenditures response contained invalid data.");
        }

        setRecentExpenditures(expenditures.slice(0, 5));
      } catch (error) {
        if (isMounted) {
          setRecentExpendituresError(
            error instanceof Error ? error.message : "Could not load recent expenditures."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoadingRecentExpenditures(false);
        }
      }
    };

    loadRecentExpenditures();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadTreatmentSalesByCategory = async () => {
      setIsLoadingTreatmentSales(true);
      setTreatmentSalesError("");

      try {
        const token = await getAuthToken();
        const query = new URLSearchParams({
          startDate: bounds.start,
          endDate: bounds.end,
        });
        const salesByCategory = await api.get<Record<string, number> | null | undefined>(
          `/dashboard/treatment/sales/per/category?${query.toString()}`,
          token
        );

        if (!isMounted) {
          return;
        }

        if (
          salesByCategory == null ||
          (Array.isArray(salesByCategory) && !salesByCategory.length)
        ) {
          setTreatmentSalesByCategory([]);
          return;
        }

        if (
          typeof salesByCategory !== "object" ||
          Array.isArray(salesByCategory) ||
          Object.entries(salesByCategory).some(
            ([category, total]) =>
              !category.trim() ||
              (total != null && (typeof total !== "number" || !Number.isFinite(total)))
          )
        ) {
          throw new Error("The treatment sales response contained invalid category totals.");
        }

        setTreatmentSalesByCategory(
          Object.entries(salesByCategory)
            .filter(([, total]) => typeof total === "number" && total > 0)
            .map(([category, total]) => ({ category, total }))
        );
      } catch (error) {
        if (isMounted) {
          setTreatmentSalesError(
            error instanceof Error ? error.message : "Could not load treatment sales by category."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoadingTreatmentSales(false);
        }
      }
    };

    loadTreatmentSalesByCategory();

    return () => {
      isMounted = false;
    };
  }, [bounds.start, bounds.end]);

  useEffect(() => {
    let isMounted = true;

    const loadTreatmentSalesCountByCategory = async () => {
      setIsLoadingTreatmentSalesCount(true);
      setTreatmentSalesCountError("");

      try {
        const token = await getAuthToken();
        const query = new URLSearchParams({
          startDate: bounds.start,
          endDate: bounds.end,
        });
        const salesCountByCategory = await api.get<Record<string, number> | null | undefined>(
          `/dashboard/treatment/sales/number/per/category?${query.toString()}`,
          token
        );

        if (!isMounted) {
          return;
        }

        if (salesCountByCategory == null) {
          setTreatmentSalesCountByCategory([]);
          return;
        }

        if (
          typeof salesCountByCategory !== "object" ||
          Array.isArray(salesCountByCategory) ||
          Object.entries(salesCountByCategory).some(
            ([category, count]) => !category.trim() || !Number.isInteger(count) || count < 0
          )
        ) {
          throw new Error("The treatment sales count response contained invalid category totals.");
        }

        setTreatmentSalesCountByCategory(
          Object.entries(salesCountByCategory)
            .filter(([, count]) => count > 0)
            .map(([category, count]) => ({ category, count }))
        );
      } catch (error) {
        if (isMounted) {
          setTreatmentSalesCountError(
            error instanceof Error
              ? error.message
              : "Could not load treatment sales counts by category."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoadingTreatmentSalesCount(false);
        }
      }
    };

    loadTreatmentSalesCountByCategory();

    return () => {
      isMounted = false;
    };
  }, [bounds.start, bounds.end]);

  useEffect(() => {
    let isMounted = true;

    const loadProductSalesCountByCategory = async () => {
      setIsLoadingProductSalesCount(true);
      setProductSalesCountError("");

      try {
        const token = await getAuthToken();
        const query = new URLSearchParams({
          startDate: bounds.start,
          endDate: bounds.end,
        });
        const salesCountByCategory = await api.get<Record<string, number> | null | undefined>(
          `/dashboard/product/sales/number/per/category?${query.toString()}`,
          token
        );

        if (!isMounted) {
          return;
        }

        if (salesCountByCategory == null) {
          setProductSalesCountByCategory([]);
          return;
        }

        if (
          typeof salesCountByCategory !== "object" ||
          Array.isArray(salesCountByCategory) ||
          Object.entries(salesCountByCategory).some(
            ([category, count]) => !category.trim() || !Number.isInteger(count) || count < 0
          )
        ) {
          throw new Error("The product sales count response contained invalid category totals.");
        }

        setProductSalesCountByCategory(
          Object.entries(salesCountByCategory)
            .filter(([, count]) => count > 0)
            .map(([category, count]) => ({ category, count }))
        );
      } catch (error) {
        if (isMounted) {
          setProductSalesCountError(
            error instanceof Error
              ? error.message
              : "Could not load product sales counts by category."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoadingProductSalesCount(false);
        }
      }
    };

    loadProductSalesCountByCategory();

    return () => {
      isMounted = false;
    };
  }, [bounds.start, bounds.end]);

  return (
    <DashboardLayout>
      <DashboardNavbar />
      <MDBox py={3}>
        <MDBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <MDBox>
            <MDTypography variant="h4" fontWeight="medium">
              Business Dashboard
            </MDTypography>
            <MDTypography variant="body2" color="text">
              Monitor sales, treatments, stock, expenses and profit performance.
            </MDTypography>
          </MDBox>
          <MDBox display="flex" alignItems="center" gap={1}>
            <FormControl sx={{ minWidth: 190 }}>
              <InputLabel shrink>Reporting period</InputLabel>
              <Select
                value={period}
                label="Reporting period"
                onChange={(event) => setPeriod(event.target.value)}
                sx={{ minHeight: 56 }}
              >
                {[
                  "Today",
                  "This Week",
                  "This Month",
                  "Last Month",
                  "This Quarter",
                  "This Year",
                  "Custom",
                ].map((option) => (
                  <MenuItem value={option} key={option}>
                    {option}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {period === "Custom" && (
              <>
                <MDInput
                  type="date"
                  label="Start date"
                  value={customStart}
                  onChange={(event) => setCustomStart(event.target.value)}
                  InputLabelProps={{ shrink: true }}
                  inputProps={{ max: customEnd || undefined }}
                  sx={{ minWidth: 155 }}
                />
                <MDInput
                  type="date"
                  label="End date"
                  value={customEnd}
                  onChange={(event) => setCustomEnd(event.target.value)}
                  InputLabelProps={{ shrink: true }}
                  inputProps={{ min: customStart || undefined }}
                  sx={{ minWidth: 155 }}
                />
              </>
            )}
          </MDBox>
        </MDBox>

        <MDBox display="flex" justifyContent="flex-end" mb={2}>
          <MDTypography variant="caption" color="text">
            Reporting dates: {bounds.start} to {bounds.end}
          </MDTypography>
        </MDBox>

        <Grid container spacing={3}>
          {dashboardCardsError && (
            <Grid item xs={12}>
              <MDAlert color="error" dismissible={false}>
                {dashboardCardsError}
              </MDAlert>
            </Grid>
          )}
          <Grid item xs={12} sm={6} lg={2.4}>
            <ComplexStatisticsCard
              color="dark"
              icon="point_of_sale"
              title="Total Sales"
              count={
                isLoadingDashboardCards
                  ? "Loading..."
                  : dashboardCards
                  ? `R${dashboardCards.totalSales.toFixed(2)}`
                  : "Unavailable"
              }
              percentage={{ color: "success", amount: "", label: "selected period" }}
            />
          </Grid>
          <Grid item xs={12} sm={6} lg={2.4}>
            <ComplexStatisticsCard
              color="primary"
              icon="calendar_month"
              title="Monthly Sales"
              count={
                isLoadingDashboardCards
                  ? "Loading..."
                  : dashboardCards
                  ? `R${dashboardCards.monthlySales.toFixed(2)}`
                  : "Unavailable"
              }
              percentage={{ color: "success", amount: "", label: "current month" }}
            />
          </Grid>
          <Grid item xs={12} sm={6} lg={2.4}>
            <ComplexStatisticsCard
              color="info"
              icon="trending_up"
              title="Average Daily Sales"
              count={
                isLoadingDashboardCards
                  ? "Loading..."
                  : dashboardCards
                  ? `R${dashboardCards.averageDailySales.toFixed(2)}`
                  : "Unavailable"
              }
              percentage={{ color: "success", amount: "", label: "per sales day" }}
            />
          </Grid>
          <Grid item xs={12} sm={6} lg={2.4}>
            <ComplexStatisticsCard
              color="success"
              icon="spa"
              title="Highest Treatment Category"
              count={
                isLoadingDashboardCards
                  ? "Loading..."
                  : dashboardCards
                  ? dashboardCards.highestTreatmentCategory.key
                  : "Unavailable"
              }
              percentage={{
                color: "success",
                amount: dashboardCards
                  ? `R${dashboardCards.highestTreatmentCategory.value.toFixed(2)}`
                  : "",
                label: `${period} sales`,
              }}
            />
          </Grid>
          <Grid item xs={12} sm={6} lg={2.4}>
            <ComplexStatisticsCard
              color="warning"
              icon="account_balance"
              title="Estimated Profit"
              count={
                isLoadingDashboardCards
                  ? "Loading..."
                  : dashboardCards
                  ? `R${dashboardCards.profit.toFixed(2)}`
                  : "Unavailable"
              }
              percentage={{
                color: dashboardCards && dashboardCards.profit < 0 ? "error" : "success",
                amount: "",
                label: period,
              }}
            />
          </Grid>
        </Grid>

        <MDBox mt={4}>
          <Grid container spacing={3}>
            <Grid item xs={12} lg={8}>
              {isLoadingSalesTrend ? (
                <MDBox minHeight="24rem" display="flex" justifyContent="center" alignItems="center">
                  <CircularProgress color="primary" />
                </MDBox>
              ) : salesTrendError ? (
                <MDAlert color="error" dismissible={false}>
                  {salesTrendError}
                </MDAlert>
              ) : !monthlySalesTrend?.length ? (
                <MDBox minHeight="24rem" display="flex" justifyContent="center" alignItems="center">
                  <MDTypography variant="body2" color="text">
                    No monthly sales data available.
                  </MDTypography>
                </MDBox>
              ) : (
                <ReportsLineChart
                  color="dark"
                  title="Monthly Sales Trend"
                  description="Revenue earned per month in South African rand (R)"
                  date={`${monthlyTrendLabels[0]} to ${
                    monthlyTrendLabels[monthlyTrendLabels.length - 1]
                  }`}
                  chart={{
                    labels: monthlyTrendLabels,
                    datasets: {
                      label: "Revenue",
                      data: monthlySalesTrend,
                      currencySymbol: "R",
                    },
                  }}
                />
              )}
            </Grid>
            <Grid item xs={12} lg={4}>
              {isLoadingTreatmentSales ||
              treatmentSalesError ||
              !treatmentSalesByCategory.length ? (
                <Card>
                  <MDBox p={2} minHeight="19.125rem">
                    <MDTypography variant="h6">Treatment Sales by Category</MDTypography>
                    <MDTypography variant="button" color="text">
                      Sales totals for {bounds.start} to {bounds.end}
                    </MDTypography>
                    {isLoadingTreatmentSales ? (
                      <MDBox
                        minHeight="15rem"
                        display="flex"
                        justifyContent="center"
                        alignItems="center"
                      >
                        <CircularProgress color="primary" />
                      </MDBox>
                    ) : treatmentSalesError ? (
                      <MDBox mt={2}>
                        <MDAlert color="error" dismissible={false}>
                          {treatmentSalesError}
                        </MDAlert>
                      </MDBox>
                    ) : (
                      <MDBox
                        minHeight="15rem"
                        display="flex"
                        justifyContent="center"
                        alignItems="center"
                      >
                        <MDTypography variant="body2" color="text">
                          No data
                        </MDTypography>
                      </MDBox>
                    )}
                  </MDBox>
                </Card>
              ) : (
                <DefaultDoughnutChart
                  icon={{ color: "success", component: "spa" }}
                  title="Treatment Sales by Category"
                  description={`Sales totals for ${bounds.start} to ${bounds.end}`}
                  chart={{
                    labels: treatmentSalesByCategory.map((item) => item.category),
                    datasets: {
                      label: "Treatment sales",
                      data: treatmentSalesByCategory.map((item) => item.total),
                      currencySymbol: "R",
                      backgroundColors: ["primary", "success", "warning", "info", "error", "dark"],
                    },
                  }}
                />
              )}
            </Grid>
          </Grid>
        </MDBox>

        <MDBox mt={4}>
          <Grid container spacing={3}>
            <Grid item xs={12} lg={6}>
              {isLoadingTreatmentSalesCount ||
              treatmentSalesCountError ||
              !treatmentSalesCountByCategory.length ? (
                <Card sx={{ height: "100%" }}>
                  <MDBox p={3}>
                    <MDTypography variant="h6">Treatment Sales by Category</MDTypography>
                    <MDTypography variant="button" color="text">
                      Number of treatments sold from {bounds.start} to {bounds.end}
                    </MDTypography>
                    {isLoadingTreatmentSalesCount ? (
                      <MDBox
                        minHeight="15rem"
                        display="flex"
                        justifyContent="center"
                        alignItems="center"
                      >
                        <CircularProgress color="primary" />
                      </MDBox>
                    ) : treatmentSalesCountError ? (
                      <MDBox mt={2}>
                        <MDAlert color="error" dismissible={false}>
                          {treatmentSalesCountError}
                        </MDAlert>
                      </MDBox>
                    ) : (
                      <MDBox
                        minHeight="15rem"
                        display="flex"
                        justifyContent="center"
                        alignItems="center"
                      >
                        <MDTypography variant="body2" color="text">
                          No treatment sales found for this period.
                        </MDTypography>
                      </MDBox>
                    )}
                  </MDBox>
                </Card>
              ) : (
                <ReportsBarChart
                  color="info"
                  title="Treatment Sales by Category"
                  description="Number of treatments sold by category"
                  date={`${bounds.start} to ${bounds.end}`}
                  chart={{
                    labels: treatmentSalesCountByCategory.map((item) => item.category),
                    datasets: {
                      label: "Treatments sold",
                      data: treatmentSalesCountByCategory.map((item) => item.count),
                    },
                  }}
                />
              )}
            </Grid>
            <Grid item xs={12} lg={6}>
              {isLoadingProductSalesCount ||
              productSalesCountError ||
              !productSalesCountByCategory.length ? (
                <Card sx={{ height: "100%" }}>
                  <MDBox p={3}>
                    <MDTypography variant="h6">Product Sales by Category</MDTypography>
                    <MDTypography variant="button" color="text">
                      Number of products sold from {bounds.start} to {bounds.end}
                    </MDTypography>
                    {isLoadingProductSalesCount ? (
                      <MDBox
                        minHeight="15rem"
                        display="flex"
                        justifyContent="center"
                        alignItems="center"
                      >
                        <CircularProgress color="primary" />
                      </MDBox>
                    ) : productSalesCountError ? (
                      <MDBox mt={2}>
                        <MDAlert color="error" dismissible={false}>
                          {productSalesCountError}
                        </MDAlert>
                      </MDBox>
                    ) : (
                      <MDBox
                        minHeight="15rem"
                        display="flex"
                        justifyContent="center"
                        alignItems="center"
                      >
                        <MDTypography variant="body2" color="text">
                          No product sales found for this period.
                        </MDTypography>
                      </MDBox>
                    )}
                  </MDBox>
                </Card>
              ) : (
                <ReportsBarChart
                  color="success"
                  title="Product Sales by Category"
                  description="Number of products sold by category"
                  date={`${bounds.start} to ${bounds.end}`}
                  chart={{
                    labels: productSalesCountByCategory.map((item) => item.category),
                    datasets: {
                      label: "Products sold",
                      data: productSalesCountByCategory.map((item) => item.count),
                    },
                  }}
                />
              )}
            </Grid>
          </Grid>
        </MDBox>

        <MDBox mt={4}>
          <Card>
            <MDBox p={3}>
              <MDBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <MDTypography variant="h6">Recent Expenditure Activity</MDTypography>
                <Link href="/expenditures">View all expenditures</Link>
              </MDBox>
              {isLoadingRecentExpenditures ? (
                <MDBox minHeight="8rem" display="flex" justifyContent="center" alignItems="center">
                  <CircularProgress color="primary" size={28} />
                </MDBox>
              ) : recentExpendituresError ? (
                <MDAlert color="error" dismissible={false}>
                  {recentExpendituresError}
                </MDAlert>
              ) : recentExpenditures.length ? (
                recentExpenditures.map((expense) => (
                  <MDBox key={expense.id} py={1.5} display="flex" justifyContent="space-between">
                    <MDBox>
                      <MDTypography variant="button" display="block">
                        {expense.name}
                      </MDTypography>
                      <MDTypography variant="caption" color="text">
                        {expense.category} · {expense.date}
                      </MDTypography>
                    </MDBox>
                    <MDTypography variant="button" fontWeight="medium">
                      R{amount(expense).toFixed(2)}
                    </MDTypography>
                  </MDBox>
                ))
              ) : (
                <MDTypography variant="body2" color="text">
                  No recent expenditures found.
                </MDTypography>
              )}
            </MDBox>
          </Card>
        </MDBox>
      </MDBox>
      <Footer />
    </DashboardLayout>
  );
}

export default Dashboard;
