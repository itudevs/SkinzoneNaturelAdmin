// @ts-nocheck

import { useEffect, useState } from "react";

import Card from "@mui/material/Card";
import FormControl from "@mui/material/FormControl";
import Grid from "@mui/material/Grid";
import Icon from "@mui/material/Icon";
import IconButton from "@mui/material/IconButton";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";

import MDAlert from "components/MDAlert";
import MDBox from "components/MDBox";
import MDButton from "components/MDButton";
import MDInput from "components/MDInput";
import MDTypography from "components/MDTypography";

import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import {
  deleteExpenditure,
  getExpenditures,
  saveExpenditure,
} from "layouts/expenditures/expenditureApi";

const categories = [
  { value: "SALARIESANDWAGES", label: "Salaries and Wages" },
  { value: "RENTANDUTILITIES", label: "Rent and Utilities" },
  { value: "TRANSPORTATION", label: "Transportation" },
  { value: "MARKETINGANDADVERTISING", label: "Marketing and Advertising" },
  { value: "EQUIPMENTANDMAINTENANCE", label: "Equipment and Maintenance" },
  { value: "SOFTWAREANDSUBSCRIPTIONS", label: "Software and Subscriptions" },
  { value: "OPERATIONALEXPENSES", label: "Operational Expenses" },
  { value: "OTHEREXPENSES", label: "Other Expenses" },
];

const getCategoryLabel = (category) =>
  categories.find((item) => item.value === category)?.label || category;

const formatLocalDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

function Expenditures() {
  const [expenses, setExpenses] = useState([]);
  const [isLoadingExpenses, setIsLoadingExpenses] = useState(true);
  const [isSavingExpense, setIsSavingExpense] = useState(false);
  const [deletingExpenseId, setDeletingExpenseId] = useState(null);
  const [dateFilter, setDateFilter] = useState(() => formatLocalDate(new Date()));
  const [form, setForm] = useState({
    name: "",
    price: "",
    category: "",
    date: "",
  });
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const loadExpenseList = async () => {
      try {
        const expenditureList = await getExpenditures();
        if (isMounted) {
          setExpenses(expenditureList);
        }
      } catch (error) {
        if (isMounted) {
          setMessage({
            color: "error",
            text: error instanceof Error ? error.message : "Could not load expenditures.",
          });
        }
      } finally {
        if (isMounted) {
          setIsLoadingExpenses(false);
        }
      }
    };

    loadExpenseList();

    return () => {
      isMounted = false;
    };
  }, []);

  const updateForm = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const addExpense = async (event) => {
    event.preventDefault();
    const price = Number(form.price);

    if (!form.name.trim() || !form.category || !form.date || form.price === "") {
      setMessage({ color: "error", text: "Complete all expenditure details." });
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      setMessage({ color: "error", text: "Enter a valid price." });
      return;
    }

    setIsSavingExpense(true);
    setMessage(null);

    try {
      await saveExpenditure({
        name: form.name.trim(),
        quantity: 1,
        price,
        category: form.category,
        date: form.date,
      });

      setForm({
        name: "",
        price: "",
        category: "",
        date: "",
      });

      try {
        setExpenses(await getExpenditures());
        setMessage({ color: "success", text: "Expenditure recorded successfully." });
      } catch (error) {
        setMessage({
          color: "error",
          text: `Expenditure was saved, but the list could not be refreshed: ${
            error instanceof Error ? error.message : "Unknown error."
          }`,
        });
      }
    } catch (error) {
      setMessage({
        color: "error",
        text: error instanceof Error ? error.message : "Could not save the expenditure.",
      });
    } finally {
      setIsSavingExpense(false);
    }
  };

  const removeExpense = async (expense) => {
    setDeletingExpenseId(expense.id);
    setMessage(null);

    try {
      await deleteExpenditure(expense.id);
      setExpenses((current) => current.filter((item) => item.id !== expense.id));
      setMessage({ color: "success", text: "Expenditure removed successfully." });
    } catch (error) {
      setMessage({
        color: "error",
        text: error instanceof Error ? error.message : "Could not remove the expenditure.",
      });
    } finally {
      setDeletingExpenseId(null);
    }
  };

  const filteredExpenses = expenses.filter(
    (expense) =>
      (!dateFilter || expense.date === dateFilter) &&
      (categoryFilter === "All" || expense.category === categoryFilter)
  );
  const filteredTotal = filteredExpenses.reduce(
    (total, expense) => total + Number(expense.quantity) * Number(expense.price),
    0
  );

  return (
    <DashboardLayout>
      <DashboardNavbar />
      <MDBox pt={6} pb={3}>
        <MDBox mb={3}>
          <MDTypography variant="h4" fontWeight="medium">
            Expenditures
          </MDTypography>
          <MDTypography variant="body2" color="text">
            Record and review expenditures.
          </MDTypography>
        </MDBox>

        {message && (
          <MDBox mb={3}>
            <MDAlert color={message.color} dismissible onClose={() => setMessage(null)}>
              {message.text}
            </MDAlert>
          </MDBox>
        )}

        <Grid container spacing={3}>
          <Grid item xs={12} lg={7}>
            <Card>
              <MDBox p={3}>
                <MDTypography variant="h6" mb={2}>
                  Expenditure List
                </MDTypography>
                <Grid container spacing={2} mb={1}>
                  <Grid item xs={12} sm={6}>
                    <MDInput
                      type="date"
                      label="Choose expenditure date"
                      value={dateFilter}
                      onChange={(event) => setDateFilter(event.target.value)}
                      InputLabelProps={{ shrink: true }}
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth>
                      <InputLabel shrink>Filter by category</InputLabel>
                      <Select
                        value={categoryFilter}
                        label="Filter by category"
                        onChange={(event) => setCategoryFilter(event.target.value)}
                        sx={{ minHeight: 56 }}
                      >
                        <MenuItem value="All">All categories</MenuItem>
                        {categories.map((category) => (
                          <MenuItem value={category.value} key={category.value}>
                            {category.label}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                </Grid>
                {dateFilter && (
                  <MDBox mb={1}>
                    <MDButton
                      type="button"
                      variant="text"
                      color="primary"
                      onClick={() => setDateFilter("")}
                    >
                      Show all dates
                    </MDButton>
                  </MDBox>
                )}
                {!isLoadingExpenses && (
                  <MDTypography variant="caption" color="text" display="block" mb={2}>
                    {dateFilter ? `Showing ${dateFilter}` : "Showing all dates"} ·{" "}
                    {filteredExpenses.length} expenditure(s) · Total: R{filteredTotal.toFixed(2)}
                  </MDTypography>
                )}
                {isLoadingExpenses ? (
                  <MDTypography variant="body2" color="text">
                    Loading expenditures...
                  </MDTypography>
                ) : filteredExpenses.length ? (
                  filteredExpenses.map((expense) => (
                    <MDBox
                      key={expense.id}
                      display="flex"
                      justifyContent="space-between"
                      alignItems="center"
                      py={1.5}
                      sx={{ borderBottom: "1px solid", borderColor: "divider" }}
                    >
                      <MDBox>
                        <MDTypography variant="button" display="block" fontWeight="medium">
                          {expense.name}
                        </MDTypography>
                        <MDTypography variant="caption" color="text">
                          {getCategoryLabel(expense.category)} | {expense.date} | Quantity:{" "}
                          {expense.quantity}
                        </MDTypography>
                      </MDBox>
                      <MDBox display="flex" alignItems="center">
                        <MDTypography variant="button" mr={1}>
                          R{(expense.quantity * expense.price).toFixed(2)}
                        </MDTypography>
                        <IconButton
                          color="error"
                          size="small"
                          aria-label={`Remove ${expense.name}`}
                          disabled={deletingExpenseId === expense.id}
                          onClick={() => removeExpense(expense)}
                        >
                          <Icon fontSize="small">delete</Icon>
                        </IconButton>
                      </MDBox>
                    </MDBox>
                  ))
                ) : (
                  <MDTypography variant="body2" color="text">
                    {dateFilter
                      ? "No expenditures found for this date. Select another date or show all dates."
                      : "No expenditures found."}
                  </MDTypography>
                )}
              </MDBox>
            </Card>
          </Grid>

          <Grid item xs={12} lg={5}>
            <Card>
              <MDBox p={3}>
                <MDTypography variant="h6" mb={2}>
                  Enter Expenditure Details
                </MDTypography>
                <MDBox component="form" onSubmit={addExpense}>
                  <MDBox mb={2}>
                    <MDInput
                      label="Name"
                      value={form.name}
                      onChange={updateForm("name")}
                      fullWidth
                    />
                  </MDBox>
                  <MDBox mb={2}>
                    <MDInput
                      type="number"
                      label="Price"
                      value={form.price}
                      onChange={updateForm("price")}
                      inputProps={{ min: 0, step: 0.01 }}
                      fullWidth
                    />
                  </MDBox>
                  <MDBox mb={2}>
                    <MDInput
                      type="date"
                      label="Date"
                      value={form.date}
                      onChange={updateForm("date")}
                      InputLabelProps={{ shrink: true }}
                      fullWidth
                    />
                  </MDBox>
                  <MDBox mb={3} px={0.5}>
                    <FormControl fullWidth>
                      <InputLabel shrink>Category</InputLabel>
                      <Select
                        value={form.category}
                        label="Category"
                        onChange={updateForm("category")}
                        sx={{ minHeight: 56 }}
                      >
                        {categories.map((category) => (
                          <MenuItem value={category.value} key={category.value}>
                            {category.label}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </MDBox>
                  <MDButton
                    type="submit"
                    variant="gradient"
                    color="primary"
                    fullWidth
                    disabled={isSavingExpense}
                  >
                    {isSavingExpense ? "Saving..." : "Record Expenditure"}
                  </MDButton>
                </MDBox>
              </MDBox>
            </Card>
          </Grid>
        </Grid>
      </MDBox>
      <Footer />
    </DashboardLayout>
  );
}

export default Expenditures;
