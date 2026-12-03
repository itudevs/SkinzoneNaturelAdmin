// @ts-nocheck

import { useEffect, useRef, useState } from "react";

import Card from "@mui/material/Card";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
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
import { LoginUserDto } from "Dtos";
import { api } from "layouts/authentication/apiClient";
import { getAuthToken, isAdminRole } from "layouts/authentication/authService";

const getErrorMessage = (error, fallback) => (error instanceof Error ? error.message : fallback);
const formatProductPrice = (price) => {
  if (price === null || price === undefined || price === "") {
    return "N/A";
  }

  const numericPrice = Number(price);
  return Number.isFinite(numericPrice) ? `R${numericPrice.toFixed(2)}` : "N/A";
};

const ADD_CATEGORY = "__add_category";

const getStockProducts = async (token) => {
  const products = await api.get("/stock/products", token);
  if (products == null) {
    return [];
  }

  if (!Array.isArray(products)) {
    throw new Error("The stock products response was not a list.");
  }

  if (products.some((product) => !product || !Number.isInteger(product.id))) {
    throw new Error("The stock products response contained an item without a valid ID.");
  }

  return products;
};

function Stock() {
  const [stockItems, setStockItems] = useState([]);
  const [deactivatedStockItems, setDeactivatedStockItems] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showDeactivatedStock, setShowDeactivatedStock] = useState(false);
  const [isLoadingDeactivatedStock, setIsLoadingDeactivatedStock] = useState(false);
  const [isLoadingStock, setIsLoadingStock] = useState(true);
  const [stockLoadError, setStockLoadError] = useState(false);
  const [categories, setCategories] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categoryTarget, setCategoryTarget] = useState("form");
  const [editingItemId, setEditingItemId] = useState(null);
  const [restockItem, setRestockItem] = useState(null);
  const [restockAmount, setRestockAmount] = useState("");
  const [isAddingStock, setIsAddingStock] = useState(false);
  const isAddingStockRef = useRef(false);
  const [form, setForm] = useState({
    name: "",
    dateReceived: "",
    category: "",
    amountAvailable: "",
    clinicalPrice: "",
    retailPrice: "",
  });
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const loadStockItems = async () => {
      try {
        const token = await getAuthToken();
        const products = await getStockProducts(token);

        if (isMounted) {
          setStockItems(products);
        }
      } catch (error) {
        if (isMounted) {
          setStockLoadError(true);
          setMessage({
            color: "error",
            text: getErrorMessage(error, "Could not load stock products."),
          });
        }
      } finally {
        if (isMounted) {
          setIsLoadingStock(false);
        }
      }
    };

    loadStockItems();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadUserRole = async () => {
      try {
        const token = await getAuthToken();
        const user = await api.get<LoginUserDto>("/user/user", token);

        if (isMounted) {
          setIsAdmin(isAdminRole(user.Role));
        }
      } catch (error) {
        if (isMounted) {
          setMessage({
            color: "error",
            text: getErrorMessage(error, "Could not verify your account role."),
          });
        }
      }
    };

    loadUserRole();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const token = await getAuthToken();
        const productCategories = await api.get("/stock/categories", token);
        setCategories(productCategories);
      } catch (error) {
        setMessage({
          color: "error",
          text: getErrorMessage(error, "Could not load product categories."),
        });
      }
    };

    loadCategories();
  }, []);

  const filteredStockItems = stockItems.filter(
    (item) =>
      item &&
      (categoryFilter === "All" || item.category === categoryFilter) &&
      String(item.name ?? "")
        .toLowerCase()
        .includes(searchTerm.toLowerCase())
  );

  const updateForm = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const resetStockForm = () =>
    setForm({
      name: "",
      dateReceived: "",
      category: "",
      amountAvailable: "",
      clinicalPrice: "",
      retailPrice: "",
    });

  const openAddCategoryDialog = (target) => {
    setCategoryTarget(target);
    setNewCategoryName("");
    setCategoryDialogOpen(true);
  };

  const addCategory = async () => {
    const categoryName = newCategoryName.trim();

    if (!categoryName) {
      setMessage({ color: "error", text: "Enter a category name." });
      return;
    }

    const existingCategory = categories.find(
      (category) => category.toLowerCase() === categoryName.toLowerCase()
    );

    if (existingCategory) {
      setMessage({ color: "error", text: "That category already exists." });
      return;
    }

    try {
      const token = await getAuthToken();
      const categoryAdded = await api.post("/stock/add/category", categoryName, token);

      if (!categoryAdded) {
        throw new Error("The category could not be added.");
      }

      setCategories((current) => [...current, categoryName]);
      if (categoryTarget === "filter") {
        setCategoryFilter(categoryName);
      } else {
        setForm((current) => ({ ...current, category: categoryName }));
      }
      setCategoryDialogOpen(false);
      setNewCategoryName("");
      setMessage({ color: "success", text: `${categoryName} category added successfully.` });
    } catch (error) {
      setMessage({
        color: "error",
        text: getErrorMessage(error, `Could not add ${categoryName}.`),
      });
    }
  };

  const addStockItem = async (event) => {
    event.preventDefault();
    if (editingItemId && !isAdmin) {
      return;
    }

    if (
      !form.name.trim() ||
      !form.dateReceived ||
      !form.category ||
      form.amountAvailable === "" ||
      form.clinicalPrice === "" ||
      form.retailPrice === ""
    ) {
      setMessage({ color: "error", text: "Please complete every stock item detail." });
      return;
    }

    const amountAvailable = Number(form.amountAvailable);
    const clinicalPrice = Number(form.clinicalPrice);
    const retailPrice = Number(form.retailPrice);

    if (
      !Number.isFinite(amountAvailable) ||
      amountAvailable < 0 ||
      !Number.isFinite(clinicalPrice) ||
      clinicalPrice < 0 ||
      !Number.isFinite(retailPrice) ||
      retailPrice < 0
    ) {
      setMessage({
        color: "error",
        text: "Amount available and both prices must be valid values.",
      });
      return;
    }

    const product = {
      ...(editingItemId ? { id: editingItemId } : {}),
      name: form.name.trim(),
      dateReceived: form.dateReceived,
      category: form.category,
      amountAvailable,
      clinicalPrice,
      retailPrice,
    };

    let itemCreated = false;

    try {
      const token = await getAuthToken();

      if (editingItemId) {
        const savedProduct = await api.post("/stock/update", product, token);
        if (!savedProduct) {
          throw new Error("The stock item could not be updated.");
        }

        setStockItems((current) =>
          current.map((item) => (item.id === editingItemId ? savedProduct : item))
        );
        setEditingItemId(null);
        resetStockForm();
        setMessage({ color: "success", text: "Stock item updated successfully." });
      } else {
        const savedProduct = await api.post("/stock/add", product, token);
        if (!savedProduct) {
          throw new Error("The stock item could not be saved.");
        }

        itemCreated = true;
        resetStockForm();
        const products = await getStockProducts(token);
        setStockItems(products);
        setMessage({ color: "success", text: "Stock item added successfully." });
      }
    } catch (error) {
      setMessage({
        color: "error",
        text: itemCreated
          ? `Stock item was saved, but the list could not be refreshed: ${getErrorMessage(
              error,
              "Unknown error."
            )}`
          : getErrorMessage(error, "Could not save the stock item."),
      });
    }
  };

  const editStockItem = (item) => {
    if (!isAdmin) {
      return;
    }

    setEditingItemId(item.id);
    setForm({
      name: item.name ?? "",
      dateReceived: item.dateReceived ?? "",
      category: item.category ?? "",
      amountAvailable: item.amountAvailable ?? "",
      clinicalPrice: item.clinicalPrice ?? "",
      retailPrice: item.retailPrice ?? "",
    });
    setMessage(null);
  };

  const deleteStockItem = async (item) => {
    try {
      const token = await getAuthToken();
      const deleted = await api.get(`/stock/remove/${item.id}`, token);

      if (!deleted) {
        throw new Error("The stock item could not be deleted.");
      }

      setStockItems((current) => current.filter((stockItem) => stockItem.id !== item.id));
      if (editingItemId === item.id) {
        setEditingItemId(null);
        setForm({
          name: "",
          dateReceived: "",
          category: "",
          amountAvailable: "",
          clinicalPrice: "",
          retailPrice: "",
        });
      }
      setMessage({
        color: "success",
        text: `${item.name || "Product"} was deleted successfully.`,
      });
    } catch (error) {
      setMessage({
        color: "error",
        text: getErrorMessage(error, `Could not delete ${item.name || "product"}.`),
      });
    }
  };

  const addStock = async () => {
    if (isAddingStockRef.current) {
      return;
    }

    const amount = Number(restockAmount);
    const currentAmount = Number(restockItem?.amountAvailable);

    if (!restockItem || !Number.isInteger(amount) || amount < 1) {
      setMessage({
        color: "error",
        text: "Enter a whole-number quantity of at least one.",
      });
      return;
    }

    if (!Number.isFinite(currentAmount) || currentAmount < 0) {
      setMessage({ color: "error", text: "The current stock quantity is invalid." });
      return;
    }

    const expectedAmount = currentAmount + amount;

    isAddingStockRef.current = true;
    setIsAddingStock(true);
    let updateAccepted = false;

    try {
      const token = await getAuthToken();
      const updateResult = await api.post<boolean, number>(
        `/stock/quantity/${encodeURIComponent(restockItem.id)}`,
        amount,
        token
      );
      if (updateResult !== true) {
        throw new Error("The stock quantity could not be increased.");
      }

      updateAccepted = true;

      const products = await getStockProducts(token);
      const refreshedProduct = products.find((product) => product.id === restockItem.id);
      if (!refreshedProduct) {
        throw new Error("The updated stock item was not present in the refreshed list.");
      }
      setStockItems(products);

      if (Number(refreshedProduct.amountAvailable) !== expectedAmount) {
        setRestockItem(null);
        setRestockAmount("");
        setMessage({
          color: "error",
          text: `The update request succeeded, but the saved quantity is ${
            refreshedProduct.amountAvailable ?? "unknown"
          } instead of ${expectedAmount}.`,
        });
        return;
      }

      setRestockItem(null);
      setRestockAmount("");
      setMessage({ color: "success", text: `Added ${amount} to ${restockItem.name} stock.` });
    } catch (error) {
      if (updateAccepted) {
        setRestockItem(null);
        setRestockAmount("");
      }
      setMessage({
        color: updateAccepted ? "warning" : "error",
        text: updateAccepted
          ? `The update request succeeded, but the saved quantity could not be verified: ${getErrorMessage(
              error,
              "Unknown error."
            )}`
          : getErrorMessage(error, `Could not add stock to ${restockItem.name}.`),
      });
    } finally {
      isAddingStockRef.current = false;
      setIsAddingStock(false);
    }
  };

  const toggleDeactivatedStock = async () => {
    if (!isAdmin) {
      return;
    }

    if (showDeactivatedStock) {
      setShowDeactivatedStock(false);
      return;
    }

    setIsLoadingDeactivatedStock(true);
    try {
      const token = await getAuthToken();
      const products = await api.get("/stock/get/deactivated", token);

      if (!Array.isArray(products)) {
        throw new Error("The deactivated stock response was not a list.");
      }

      setDeactivatedStockItems(products);
      setShowDeactivatedStock(true);
    } catch (error) {
      setMessage({
        color: "error",
        text: getErrorMessage(error, "Could not load deactivated products."),
      });
    } finally {
      setIsLoadingDeactivatedStock(false);
    }
  };

  const activateStockItem = async (item) => {
    if (!isAdmin) {
      return;
    }

    try {
      const token = await getAuthToken();
      const activated = await api.post(`/stock/activate/${item.id}`, undefined, token);

      if (!activated) {
        throw new Error("The stock item could not be activated.");
      }

      setDeactivatedStockItems((current) => current.filter((product) => product.id !== item.id));
      setStockItems((current) => [...current.filter((product) => product.id !== item.id), item]);
      setMessage({ color: "success", text: `${item.name || "Product"} was restored.` });
    } catch (error) {
      setMessage({
        color: "error",
        text: getErrorMessage(error, `Could not restore ${item.name || "product"}.`),
      });
    }
  };

  return (
    <DashboardLayout>
      <DashboardNavbar />
      <MDBox pt={6} pb={3}>
        <MDBox mb={3}>
          <MDTypography variant="h4" fontWeight="medium">
            Stock List
          </MDTypography>
          <MDTypography variant="body2" color="text">
            Add, view, and remove products from the stock list.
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
                <MDBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <MDTypography variant="h6">Stock Products</MDTypography>
                  {isAdmin && (
                    <MDButton
                      variant="text"
                      color="primary"
                      disabled={isLoadingDeactivatedStock}
                      onClick={toggleDeactivatedStock}
                    >
                      {isLoadingDeactivatedStock
                        ? "Loading..."
                        : showDeactivatedStock
                        ? "Hide deactivated"
                        : "View deactivated"}
                    </MDButton>
                  )}
                </MDBox>
                <MDBox mb={2}>
                  <MDInput
                    label="Search stock item"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    fullWidth
                  />
                </MDBox>
                <MDBox mb={3} px={0.5}>
                  <FormControl fullWidth sx={{ minWidth: 0 }}>
                    <InputLabel shrink>Filter by category</InputLabel>
                    <Select
                      value={categoryFilter}
                      label="Filter by category"
                      onChange={(event) => {
                        if (event.target.value === ADD_CATEGORY) {
                          openAddCategoryDialog("filter");
                        } else {
                          setCategoryFilter(event.target.value);
                        }
                      }}
                      sx={{ minHeight: 56 }}
                    >
                      <MenuItem value="All">All categories</MenuItem>
                      {categories.map((category) => (
                        <MenuItem value={category} key={category}>
                          {category}
                        </MenuItem>
                      ))}
                      <MenuItem value={ADD_CATEGORY}>
                        <Icon fontSize="small" sx={{ mr: 1 }}>
                          add
                        </Icon>
                        Add category
                      </MenuItem>
                    </Select>
                  </FormControl>
                </MDBox>
                <MDBox mt={1}>
                  {isLoadingStock ? (
                    <MDTypography variant="body2" color="text">
                      Loading stock products...
                    </MDTypography>
                  ) : stockLoadError ? (
                    <MDTypography variant="body2" color="text">
                      Stock products could not be loaded.
                    </MDTypography>
                  ) : filteredStockItems.length ? (
                    filteredStockItems.map((item) => (
                      <MDBox
                        key={item.id}
                        display="flex"
                        justifyContent="space-between"
                        alignItems="center"
                        py={1.5}
                        sx={{ borderBottom: "1px solid", borderColor: "divider" }}
                      >
                        <MDBox>
                          <MDTypography variant="button" fontWeight="medium" display="block">
                            {item.name || "Unnamed product"}
                          </MDTypography>
                          <MDTypography variant="caption" color="text">
                            {item.category || "Uncategorized"} | Received:{" "}
                            {item.dateReceived || "N/A"} | Available:{" "}
                            {item.amountAvailable ?? "N/A"}
                          </MDTypography>
                        </MDBox>
                        <MDBox display="flex" alignItems="center">
                          <MDTypography variant="button" fontWeight="medium" mr={1}>
                            {formatProductPrice(item.retailPrice ?? item.clinicalPrice)}
                          </MDTypography>
                          <IconButton
                            size="small"
                            color="success"
                            aria-label={`Add stock for ${item.name || "product"}`}
                            onClick={() => {
                              setRestockItem(item);
                              setRestockAmount("");
                            }}
                          >
                            <Icon fontSize="small">add</Icon>
                          </IconButton>
                          {isAdmin && (
                            <IconButton
                              size="small"
                              color="primary"
                              aria-label={`Edit ${item.name || "product"}`}
                              onClick={() => editStockItem(item)}
                            >
                              <Icon fontSize="small">edit</Icon>
                            </IconButton>
                          )}
                          <IconButton
                            size="small"
                            color="error"
                            aria-label={`Delete ${item.name || "product"}`}
                            onClick={() => deleteStockItem(item)}
                          >
                            <Icon fontSize="small">delete</Icon>
                          </IconButton>
                        </MDBox>
                      </MDBox>
                    ))
                  ) : (
                    <MDTypography variant="body2" color="text">
                      No stock products found.
                    </MDTypography>
                  )}
                </MDBox>
                {isAdmin && showDeactivatedStock && (
                  <MDBox mt={3}>
                    <MDTypography variant="h6" mb={1}>
                      Deactivated Products
                    </MDTypography>
                    {deactivatedStockItems.length ? (
                      deactivatedStockItems.map((item) => (
                        <MDBox
                          key={item.id}
                          display="flex"
                          justifyContent="space-between"
                          alignItems="center"
                          py={1.5}
                          sx={{ borderBottom: "1px solid", borderColor: "divider" }}
                        >
                          <MDBox>
                            <MDTypography variant="button" fontWeight="medium" display="block">
                              {item.name || "Unnamed product"}
                            </MDTypography>
                            <MDTypography variant="caption" color="text">
                              {item.category || "Uncategorized"} | Available:{" "}
                              {item.amountAvailable ?? "N/A"}
                            </MDTypography>
                          </MDBox>
                          <MDBox display="flex" alignItems="center">
                            <MDTypography variant="button" fontWeight="medium" mr={1}>
                              {formatProductPrice(item.retailPrice ?? item.clinicalPrice)}
                            </MDTypography>
                            <IconButton
                              size="small"
                              color="success"
                              aria-label={`Restore ${item.name || "product"}`}
                              onClick={() => activateStockItem(item)}
                            >
                              <Icon fontSize="small">restore</Icon>
                            </IconButton>
                          </MDBox>
                        </MDBox>
                      ))
                    ) : (
                      <MDTypography variant="body2" color="text">
                        No deactivated products found.
                      </MDTypography>
                    )}
                  </MDBox>
                )}
              </MDBox>
            </Card>
          </Grid>

          <Grid item xs={12} lg={5}>
            <Card>
              <MDBox p={3}>
                <MDTypography variant="h6" mb={2}>
                  Add Stock Item
                </MDTypography>
                <MDBox component="form" onSubmit={addStockItem}>
                  <MDBox mb={2}>
                    <MDInput
                      label="Product name"
                      value={form.name}
                      onChange={updateForm("name")}
                      fullWidth
                    />
                  </MDBox>
                  <MDBox mb={3}>
                    <MDInput
                      type="date"
                      label="Date received"
                      value={form.dateReceived}
                      onChange={updateForm("dateReceived")}
                      InputLabelProps={{ shrink: true }}
                      fullWidth
                    />
                  </MDBox>
                  <MDBox mb={3} px={0.5}>
                    <FormControl fullWidth sx={{ minWidth: 0 }}>
                      <InputLabel shrink>Category</InputLabel>
                      <Select
                        value={form.category}
                        label="Category"
                        onChange={(event) => {
                          if (event.target.value === ADD_CATEGORY) {
                            openAddCategoryDialog("form");
                          } else {
                            updateForm("category")(event);
                          }
                        }}
                        sx={{ minHeight: 56 }}
                      >
                        {categories.map((category) => (
                          <MenuItem value={category} key={category}>
                            {category}
                          </MenuItem>
                        ))}
                        <MenuItem value={ADD_CATEGORY}>
                          <Icon fontSize="small" sx={{ mr: 1 }}>
                            add
                          </Icon>
                          Add category
                        </MenuItem>
                      </Select>
                    </FormControl>
                  </MDBox>
                  <MDBox mb={2}>
                    <MDInput
                      type="number"
                      label="Quantity"
                      value={form.amountAvailable}
                      onChange={updateForm("amountAvailable")}
                      inputProps={{ min: 0 }}
                      fullWidth
                    />
                  </MDBox>
                  <MDBox mb={3}>
                    <MDInput
                      type="number"
                      label="Clinical price"
                      value={form.clinicalPrice}
                      onChange={updateForm("clinicalPrice")}
                      inputProps={{ min: 0, step: 0.01 }}
                      fullWidth
                    />
                  </MDBox>
                  <MDBox mb={3}>
                    <MDInput
                      type="number"
                      label="Retail price"
                      value={form.retailPrice}
                      onChange={updateForm("retailPrice")}
                      inputProps={{ min: 0, step: 0.01 }}
                      fullWidth
                    />
                  </MDBox>
                  <MDButton type="submit" variant="gradient" color="primary" fullWidth>
                    {editingItemId ? "Update Stock Item" : "Add Stock Item"}
                  </MDButton>
                  {editingItemId && (
                    <MDButton
                      type="button"
                      variant="text"
                      color="dark"
                      fullWidth
                      onClick={() => {
                        setEditingItemId(null);
                        setForm({
                          name: "",
                          dateReceived: "",
                          category: "",
                          amountAvailable: "",
                          clinicalPrice: "",
                        });
                      }}
                    >
                      Cancel edit
                    </MDButton>
                  )}
                </MDBox>
              </MDBox>
            </Card>
          </Grid>
        </Grid>
      </MDBox>
      <Dialog
        open={categoryDialogOpen}
        onClose={() => {
          setCategoryDialogOpen(false);
          setNewCategoryName("");
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Add category</DialogTitle>
        <DialogContent>
          <MDInput
            label="Category name"
            value={newCategoryName}
            onChange={(event) => setNewCategoryName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addCategory();
              }
            }}
            fullWidth
            autoFocus
          />
        </DialogContent>
        <DialogActions>
          <MDButton
            variant="text"
            color="dark"
            onClick={() => {
              setCategoryDialogOpen(false);
              setNewCategoryName("");
            }}
          >
            Cancel
          </MDButton>
          <MDButton variant="gradient" color="primary" onClick={addCategory}>
            Add category
          </MDButton>
        </DialogActions>
      </Dialog>
      <Dialog
        open={Boolean(restockItem)}
        onClose={() => {
          if (!isAddingStock) {
            setRestockItem(null);
            setRestockAmount("");
          }
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Add stock</DialogTitle>
        <DialogContent>
          <MDTypography variant="body2" color="text" mb={2}>
            Current stock for {restockItem?.name}: {restockItem?.amountAvailable}
          </MDTypography>
          <MDInput
            type="number"
            label="Quantity to add"
            value={restockAmount}
            onChange={(event) => setRestockAmount(event.target.value)}
            inputProps={{ min: 1 }}
            fullWidth
            autoFocus
            disabled={isAddingStock}
          />
        </DialogContent>
        <DialogActions>
          <MDButton
            variant="text"
            color="dark"
            disabled={isAddingStock}
            onClick={() => {
              setRestockItem(null);
              setRestockAmount("");
            }}
          >
            Cancel
          </MDButton>
          <MDButton
            variant="gradient"
            color="primary"
            disabled={isAddingStock}
            aria-busy={isAddingStock}
            onClick={addStock}
          >
            {isAddingStock ? (
              <MDBox display="flex" alignItems="center" justifyContent="center" gap={1}>
                <CircularProgress size={16} color="inherit" />
                Adding...
              </MDBox>
            ) : (
              "Add stock"
            )}
          </MDButton>
        </DialogActions>
      </Dialog>
      <Footer />
    </DashboardLayout>
  );
}

export default Stock;
