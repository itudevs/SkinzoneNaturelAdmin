// @ts-nocheck

import { useEffect, useState } from "react";

import Card from "@mui/material/Card";
import FormControl from "@mui/material/FormControl";
import Grid from "@mui/material/Grid";
import Icon from "@mui/material/Icon";
import InputLabel from "@mui/material/InputLabel";
import ListSubheader from "@mui/material/ListSubheader";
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
import MDPagination from "components/MDPagination";
import { ProductListDto, SaleDto, SaleListDto } from "Dtos";
import { api } from "layouts/authentication/apiClient";
import { getAuthToken } from "layouts/authentication/authService";
import { createClient, getClientDisplayName, getClients } from "layouts/clients/clientApi";
import ClientConsultationForm from "layouts/clients/ClientConsultationForm";
import { markClientConsultationSynced, saveClientConsultation } from "layouts/clients/clientStore";

const SALES_LIST_ENDPOINT = "/sale/sales";
const TREATMENT_LIST_ENDPOINT = "/sale/treatments";
const PRODUCT_LIST_ENDPOINT = "/sale/products";
const SAVE_SALE_ENDPOINT = "/sale/save/sale";
const SAVE_FORM_ENDPOINT = "/sale/save/form";
const SALES_PAGE_SIZES = [5, 10, 15, 20, 25];

const getAvailableProductQuantity = (product) =>
  Number.isInteger(product?.quantity) && product.quantity > 0 ? product.quantity : 0;

const getSalesList = async (token) => {
  const salesList = await api.get<Array<SaleListDto>>(SALES_LIST_ENDPOINT, token);

  if (!Array.isArray(salesList)) {
    throw new Error("The sales response was not a list.");
  }

  return salesList;
};

function Sales() {
  const [treatments, setTreatments] = useState([]);
  const [products, setProducts] = useState([]);
  const [clients, setClients] = useState([]);
  const [isLoadingClients, setIsLoadingClients] = useState(true);
  const [isSavingSale, setIsSavingSale] = useState(false);
  const [isAddingClient, setIsAddingClient] = useState(false);
  const [consultationClient, setConsultationClient] = useState(null);
  const [sales, setSales] = useState([]);
  const [isLoadingSales, setIsLoadingSales] = useState(true);
  const [salesStartDate, setSalesStartDate] = useState("");
  const [salesEndDate, setSalesEndDate] = useState("");
  const [salesPageSize, setSalesPageSize] = useState(10);
  const [salesPage, setSalesPage] = useState(0);
  const [saleForm, setSaleForm] = useState({
    clientId: "",
    treatmentIds: [],
    productIds: [],
    productQuantities: {},
  });
  const [newClient, setNewClient] = useState({
    name: "",
    surname: "",
    phone: "",
    email: "",
    address: "",
  });
  const [showAddClient, setShowAddClient] = useState(false);
  const [message, setMessage] = useState(null);
  const [treatmentSearch, setTreatmentSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");

  useEffect(() => {
    let isMounted = true;

    const loadClientList = async () => {
      try {
        const clientList = await getClients();
        if (isMounted) {
          setClients(clientList);
        }
      } catch (error) {
        if (isMounted) {
          setMessage({
            color: "error",
            text: error instanceof Error ? error.message : "Could not load clients.",
          });
        }
      } finally {
        if (isMounted) {
          setIsLoadingClients(false);
        }
      }
    };

    loadClientList();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      try {
        const token = await getAuthToken();
        const [salesList, treatmentList, productList] = await Promise.all([
          getSalesList(token),
          api.get(TREATMENT_LIST_ENDPOINT, token),
          api.get<Array<ProductListDto> | null>(PRODUCT_LIST_ENDPOINT, token),
        ]);
        const availableTreatments =
          treatmentList === null || treatmentList === undefined ? [] : treatmentList;
        const availableProducts =
          productList === null || productList === undefined ? [] : productList;

        if (!Array.isArray(availableTreatments) || !Array.isArray(availableProducts)) {
          throw new Error("The product and treatment responses must be lists.");
        }

        if (
          availableProducts.some(
            (product) => !Number.isInteger(product?.quantity) || product.quantity < 0
          )
        ) {
          throw new Error(
            "The products response must include a non-negative integer stock quantity for every product."
          );
        }

        if (isMounted) {
          setSales(salesList);
          setTreatments(availableTreatments);
          setProducts(availableProducts);
        }
      } catch (error) {
        if (isMounted) {
          setMessage({
            color: "error",
            text: error instanceof Error ? error.message : "Could not load sales data.",
          });
        }
      } finally {
        if (isMounted) {
          setIsLoadingSales(false);
        }
      }
    };

    loadData();
    return () => {
      isMounted = false;
    };
  }, []);

  const selectedTreatments = treatments.filter((item) => saleForm.treatmentIds.includes(item.id));
  const selectedProducts = products.filter((item) => saleForm.productIds.includes(item.id));
  const selectedItems = [...selectedTreatments, ...selectedProducts];
  const selectedProductQuantities = saleForm.productIds.map((productId) =>
    Number(saleForm.productQuantities[productId] || 0)
  );
  const total =
    selectedTreatments.reduce((sum, item) => sum + Number(item.price), 0) +
    selectedProducts.reduce(
      (sum, item) => sum + Number(item.price) * Number(saleForm.productQuantities[item.id] || 0),
      0
    );

  const updateSaleForm = (field) => (event) =>
    setSaleForm((current) => ({ ...current, [field]: event.target.value }));

  const selectedClient = clients.find((client) => client.id === Number(saleForm.clientId));
  const isSalesDateRangeValid = !salesStartDate || !salesEndDate || salesStartDate <= salesEndDate;
  const filteredSales = sales
    .slice()
    .sort((saleA, saleB) =>
      `${saleB.date}T${saleB.time}`.localeCompare(`${saleA.date}T${saleA.time}`)
    )
    .filter(
      (sale) =>
        isSalesDateRangeValid &&
        (!salesStartDate || sale.date >= salesStartDate) &&
        (!salesEndDate || sale.date <= salesEndDate)
    );
  const salesPageCount = Math.ceil(filteredSales.length / salesPageSize);
  const paginatedSales = filteredSales.slice(
    salesPage * salesPageSize,
    (salesPage + 1) * salesPageSize
  );
  const salesStartEntry = filteredSales.length ? salesPage * salesPageSize + 1 : 0;
  const salesEndEntry = Math.min((salesPage + 1) * salesPageSize, filteredSales.length);

  const saveConsultation = (answers) => {
    const now = new Date();
    const formDto = {
      date: answers.consultationDate,
      todayTreatmentGoal: answers.treatmentGoal,
      answers,
      time: now.toTimeString().slice(0, 5),
      client: {
        name: consultationClient.name,
        surname: consultationClient.surname,
        phone: consultationClient.phone,
        email: consultationClient.email,
        address: consultationClient.address,
      },
    };

    try {
      const updatedClients = saveClientConsultation(clients, consultationClient.id, {
        ...answers,
        pendingFormDto: formDto,
      });
      const updatedClient = updatedClients.find((client) => client.id === consultationClient.id);
      setClients(updatedClients);
      setConsultationClient(updatedClient);
      setMessage({
        color: "success",
        text: "Consultation saved locally. It will be sent when you save this client's sale.",
      });
      return true;
    } catch (error) {
      setMessage({
        color: "error",
        text: error instanceof Error ? error.message : "Could not save the consultation form.",
      });
      return false;
    }
  };

  const addClient = async () => {
    if (!newClient.name.trim() || !newClient.surname.trim() || !newClient.phone.trim()) {
      setMessage({
        color: "error",
        text: "Enter the new client's name, surname, and phone number.",
      });
      return;
    }

    const clientDto = {
      name: newClient.name.trim(),
      surname: newClient.surname.trim(),
      phone: newClient.phone.trim(),
      email: newClient.email.trim(),
      address: newClient.address.trim(),
    };

    setIsAddingClient(true);
    try {
      try {
        await createClient(clientDto);
      } catch (error) {
        setMessage({
          color: "error",
          text: error instanceof Error ? error.message : "Could not add the client.",
        });
        return;
      }

      setNewClient({ name: "", surname: "", phone: "", email: "", address: "" });
      setShowAddClient(false);
      try {
        const refreshedClients = await getClients();
        setClients(refreshedClients);
        const createdClient = refreshedClients.find(
          (client) =>
            client.name.toLowerCase() === clientDto.name.toLowerCase() &&
            client.surname.toLowerCase() === clientDto.surname.toLowerCase() &&
            client.phone === clientDto.phone
        );
        if (createdClient) {
          setSaleForm((current) => ({ ...current, clientId: createdClient.id }));
        }
        setMessage({
          color: createdClient ? "success" : "warning",
          text: createdClient
            ? "Client added and selected."
            : "Client added, but could not find it in the refreshed list.",
        });
      } catch (error) {
        setMessage({
          color: "warning",
          text: `Client added, but the client list could not be refreshed: ${
            error instanceof Error ? error.message : "Unknown error."
          }`,
        });
      }
    } finally {
      setIsAddingClient(false);
    }
  };

  const saveSale = async (event) => {
    event.preventDefault();

    if (!saleForm.clientId || !selectedItems.length) {
      setMessage({ color: "error", text: "Complete all sale details before saving." });
      return;
    }

    const hasInvalidProductQuantity = saleForm.productIds.some((productId, index) => {
      const product = products.find((item) => item.id === productId);
      const quantity = selectedProductQuantities[index];
      return (
        !product ||
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        quantity > getAvailableProductQuantity(product)
      );
    });

    if (hasInvalidProductQuantity) {
      setMessage({
        color: "error",
        text: "Enter a valid quantity for each selected product without exceeding its available stock.",
      });
      return;
    }

    const client = clients.find((item) => item.id === Number(saleForm.clientId));
    if (!client) {
      setMessage({ color: "error", text: "The selected client could not be found." });
      return;
    }

    setIsSavingSale(true);
    try {
      const token = await getAuthToken();
      const saleDto: SaleDto = {
        saleTotal: total,
        products: saleForm.productIds,
        treatments: saleForm.treatmentIds,
        productQuantity: selectedProductQuantities,
        client: {
          name: client.name,
          surname: client.surname,
          phone: client.phone,
          email: client.email,
          address: client.address,
        },
      };
      await api.post<void, SaleDto>(SAVE_SALE_ENDPOINT, saleDto, token);
      let salesRefreshError = null;
      try {
        setSales(await getSalesList(token));
      } catch (error) {
        salesRefreshError =
          error instanceof Error ? error.message : "The sales list could not be refreshed.";
      }

      setSalesPage(0);
      setSaleForm({
        clientId: "",
        treatmentIds: [],
        productIds: [],
        productQuantities: {},
      });

      const pendingForms = (client.consultationForms || []).filter((form) => form.pendingFormDto);
      let updatedClients = clients;
      try {
        for (const form of pendingForms) {
          await api.post(SAVE_FORM_ENDPOINT, form.pendingFormDto, token);
          updatedClients = markClientConsultationSynced(updatedClients, client.id, form.id);
        }

        if (updatedClients !== clients) {
          setClients(updatedClients);
        }
        const saveMessage = pendingForms.length
          ? "Sale and consultation form saved successfully."
          : "Sale saved successfully.";
        setMessage({
          color: salesRefreshError ? "warning" : "success",
          text: `${saveMessage}${
            salesRefreshError ? ` The sales list could not be refreshed: ${salesRefreshError}` : ""
          }`,
        });
      } catch (error) {
        if (updatedClients !== clients) {
          setClients(updatedClients);
        }
        setMessage({
          color: "warning",
          text: `Sale saved, but consultation form sync did not finish. The form remains saved locally and may be sent again: ${
            error instanceof Error ? error.message : "Unknown error."
          }${
            salesRefreshError ? ` The sales list could not be refreshed: ${salesRefreshError}` : ""
          }`,
        });
      }
    } catch (error) {
      setMessage({
        color: "error",
        text: error instanceof Error ? error.message : "Could not save the sale.",
      });
    } finally {
      setIsSavingSale(false);
    }
  };

  return (
    <DashboardLayout>
      <DashboardNavbar />
      <MDBox pt={6} pb={3}>
        <MDBox mb={3}>
          <MDTypography variant="h4" fontWeight="medium">
            Manage Sales
          </MDTypography>
          <MDTypography variant="body2" color="text">
            Record sales and review completed transactions.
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
                  Enter Sale Details
                </MDTypography>
                <MDBox component="form" onSubmit={saveSale}>
                  <MDBox mb={2}>
                    <FormControl fullWidth>
                      <InputLabel shrink>Client</InputLabel>
                      <Select
                        value={saleForm.clientId}
                        label="Client"
                        onChange={updateSaleForm("clientId")}
                        sx={{ minHeight: 56 }}
                      >
                        {isLoadingClients && <MenuItem disabled>Loading clients...</MenuItem>}
                        {!isLoadingClients && clients.length === 0 && (
                          <MenuItem disabled>No clients found</MenuItem>
                        )}
                        {clients.map((client) => (
                          <MenuItem value={client.id} key={client.id}>
                            {getClientDisplayName(client)}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </MDBox>
                  {selectedClient && (
                    <MDBox mb={1}>
                      <MDButton
                        type="button"
                        variant="text"
                        color="primary"
                        onClick={() => {
                          setMessage(null);
                          setConsultationClient(selectedClient);
                        }}
                      >
                        New consultation form
                      </MDButton>
                    </MDBox>
                  )}
                  <MDButton
                    type="button"
                    variant="text"
                    color="primary"
                    onClick={() => setShowAddClient((current) => !current)}
                  >
                    {showAddClient ? "Cancel add client" : "Add client"}
                  </MDButton>
                  {showAddClient && (
                    <MDBox mt={1} mb={2}>
                      <MDBox mb={2}>
                        <MDInput
                          label="Client name"
                          value={newClient.name}
                          onChange={(event) =>
                            setNewClient((current) => ({ ...current, name: event.target.value }))
                          }
                          fullWidth
                        />
                      </MDBox>
                      <MDBox mb={2}>
                        <MDInput
                          label="Client surname"
                          value={newClient.surname}
                          onChange={(event) =>
                            setNewClient((current) => ({ ...current, surname: event.target.value }))
                          }
                          fullWidth
                        />
                      </MDBox>
                      <MDBox mb={2}>
                        <MDInput
                          label="Phone number"
                          value={newClient.phone}
                          onChange={(event) =>
                            setNewClient((current) => ({ ...current, phone: event.target.value }))
                          }
                          fullWidth
                        />
                      </MDBox>
                      <MDBox mb={2}>
                        <MDInput
                          type="email"
                          label="Email"
                          value={newClient.email}
                          onChange={(event) =>
                            setNewClient((current) => ({ ...current, email: event.target.value }))
                          }
                          fullWidth
                        />
                      </MDBox>
                      <MDInput
                        label="Address"
                        value={newClient.address}
                        onChange={(event) =>
                          setNewClient((current) => ({ ...current, address: event.target.value }))
                        }
                        fullWidth
                      />
                      <MDBox mt={2}>
                        <MDButton
                          type="button"
                          variant="gradient"
                          color="primary"
                          disabled={isAddingClient}
                          onClick={addClient}
                        >
                          {isAddingClient ? "Saving..." : "Save client"}
                        </MDButton>
                      </MDBox>
                    </MDBox>
                  )}
                  <MDBox mb={2}>
                    <FormControl fullWidth>
                      <InputLabel shrink>Select treatments</InputLabel>
                      <Select
                        multiple
                        value={saleForm.treatmentIds}
                        label="Select treatments"
                        onChange={(event) =>
                          setSaleForm((current) => ({
                            ...current,
                            treatmentIds: event.target.value,
                          }))
                        }
                        renderValue={(selected) =>
                          treatments
                            .filter((item) => selected.includes(item.id))
                            .map((item) => item.name)
                            .join(", ")
                        }
                        sx={{ minHeight: 56 }}
                      >
                        <ListSubheader>
                          <MDInput
                            label="Search treatments"
                            value={treatmentSearch}
                            onChange={(event) => setTreatmentSearch(event.target.value)}
                            onKeyDown={(event) => event.stopPropagation()}
                            onClick={(event) => event.stopPropagation()}
                            fullWidth
                          />
                        </ListSubheader>
                        {treatments
                          .filter((item) =>
                            item.name.toLowerCase().includes(treatmentSearch.toLowerCase())
                          )
                          .map((item) => (
                            <MenuItem value={item.id} key={item.id}>
                              {item.name} — R{Number(item.price).toFixed(2)}
                            </MenuItem>
                          ))}
                      </Select>
                    </FormControl>
                  </MDBox>
                  <MDBox mb={2}>
                    <FormControl fullWidth>
                      <InputLabel shrink>Select products</InputLabel>
                      <Select
                        multiple
                        value={saleForm.productIds}
                        label="Select products"
                        onChange={(event) => {
                          const productIds = Array.isArray(event.target.value)
                            ? event.target.value
                            : [];
                          setSaleForm((current) => {
                            const productQuantities = {};
                            productIds.forEach((productId) => {
                              const product = products.find((item) => item.id === productId);
                              const availableQuantity = getAvailableProductQuantity(product);
                              const quantity = Number(current.productQuantities[productId]) || 1;
                              productQuantities[productId] = Math.min(quantity, availableQuantity);
                            });

                            return { ...current, productIds, productQuantities };
                          });
                        }}
                        renderValue={(selected) =>
                          products
                            .filter((item) => selected.includes(item.id))
                            .map((item) => item.name)
                            .join(", ")
                        }
                        sx={{ minHeight: 56 }}
                      >
                        <ListSubheader>
                          <MDInput
                            label="Search products"
                            value={productSearch}
                            onChange={(event) => setProductSearch(event.target.value)}
                            onKeyDown={(event) => event.stopPropagation()}
                            onClick={(event) => event.stopPropagation()}
                            fullWidth
                          />
                        </ListSubheader>
                        {products
                          .filter((item) =>
                            item.name.toLowerCase().includes(productSearch.toLowerCase())
                          )
                          .map((item) => (
                            <MenuItem
                              value={item.id}
                              key={item.id}
                              disabled={getAvailableProductQuantity(item) === 0}
                            >
                              {item.name} — R{Number(item.price).toFixed(2)} (
                              {getAvailableProductQuantity(item)} available)
                            </MenuItem>
                          ))}
                      </Select>
                    </FormControl>
                  </MDBox>
                  {selectedProducts.map((product) => {
                    const availableQuantity = getAvailableProductQuantity(product);
                    return (
                      <MDBox key={product.id} mt={2}>
                        <MDInput
                          type="number"
                          label={`${product.name} quantity`}
                          value={saleForm.productQuantities[product.id] ?? 1}
                          onChange={(event) => {
                            const value = event.target.value;
                            const parsedQuantity = Number(value);
                            const quantity =
                              value === ""
                                ? ""
                                : Number.isFinite(parsedQuantity)
                                ? Math.min(
                                    Math.max(Math.floor(parsedQuantity), 1),
                                    availableQuantity
                                  )
                                : "";
                            setSaleForm((current) => ({
                              ...current,
                              productQuantities: {
                                ...current.productQuantities,
                                [product.id]: quantity,
                              },
                            }));
                          }}
                          inputProps={{ min: 1, max: availableQuantity, step: 1 }}
                          fullWidth
                        />
                        <MDTypography variant="caption" color="text">
                          {availableQuantity} available in stock
                        </MDTypography>
                      </MDBox>
                    );
                  })}
                  <MDBox mt={2} mb={3}>
                    <MDTypography variant="caption" color="text" display="block">
                      Each selected treatment is counted once. Set a quantity for each product;
                      quantities cannot exceed available stock.
                    </MDTypography>
                  </MDBox>
                  <MDTypography variant="button" display="block" mb={2}>
                    Total: R{total.toFixed(2)}
                  </MDTypography>
                  <MDButton
                    type="submit"
                    variant="gradient"
                    color="primary"
                    fullWidth
                    disabled={isSavingSale}
                  >
                    {isSavingSale ? "Saving..." : "Save Sale"}
                  </MDButton>
                </MDBox>
              </MDBox>
            </Card>
          </Grid>

          <Grid item xs={12} lg={5}>
            <Card>
              <MDBox p={3}>
                <MDTypography variant="h6" mb={2}>
                  Sales List
                </MDTypography>
                <Grid container spacing={2} mb={2}>
                  <Grid item xs={12} sm={6}>
                    <MDInput
                      type="date"
                      label="From date"
                      value={salesStartDate}
                      onChange={(event) => {
                        setSalesStartDate(event.target.value);
                        setSalesPage(0);
                      }}
                      InputLabelProps={{ shrink: true }}
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <MDInput
                      type="date"
                      label="To date"
                      value={salesEndDate}
                      onChange={(event) => {
                        setSalesEndDate(event.target.value);
                        setSalesPage(0);
                      }}
                      InputLabelProps={{ shrink: true }}
                      fullWidth
                    />
                  </Grid>
                </Grid>
                <FormControl fullWidth sx={{ mb: 2 }}>
                  <InputLabel shrink>Sales per page</InputLabel>
                  <Select
                    value={salesPageSize}
                    label="Sales per page"
                    onChange={(event) => {
                      setSalesPageSize(Number(event.target.value));
                      setSalesPage(0);
                    }}
                    sx={{ minHeight: 56 }}
                  >
                    {SALES_PAGE_SIZES.map((pageSize) => (
                      <MenuItem value={pageSize} key={pageSize}>
                        {pageSize}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                {isLoadingSales ? (
                  <MDTypography variant="body2" color="text">
                    Loading sales...
                  </MDTypography>
                ) : !isSalesDateRangeValid ? (
                  <MDTypography variant="body2" color="error">
                    The start date must be on or before the end date.
                  </MDTypography>
                ) : filteredSales.length ? (
                  <MDBox sx={{ maxHeight: 620, overflowY: "auto" }}>
                    {paginatedSales.map((sale, index) => (
                      <MDBox
                        key={`${sale.email}-${sale.date}-${sale.time}-${index}`}
                        py={1.5}
                        sx={{ borderBottom: "1px solid", borderColor: "divider" }}
                      >
                        <MDTypography variant="button" display="block">
                          {sale.fullName}
                        </MDTypography>
                        <MDTypography variant="caption" color="text" display="block">
                          {sale.email}
                        </MDTypography>
                        <MDTypography variant="caption" color="text">
                          {sale.date} {sale.time} | R{Number(sale.total).toFixed(2)}
                        </MDTypography>
                      </MDBox>
                    ))}
                  </MDBox>
                ) : (
                  <MDTypography variant="body2" color="text">
                    No sales found for the selected dates.
                  </MDTypography>
                )}
                {!isLoadingSales && isSalesDateRangeValid && filteredSales.length > 0 && (
                  <MDBox
                    display="flex"
                    flexDirection={{ xs: "column", sm: "row" }}
                    justifyContent="space-between"
                    alignItems={{ xs: "flex-start", sm: "center" }}
                    mt={2}
                  >
                    <MDTypography variant="caption" color="text" mb={{ xs: 2, sm: 0 }}>
                      Showing {salesStartEntry} to {salesEndEntry} of {filteredSales.length} sales
                      {salesPageCount > 1 && ` | Page ${salesPage + 1} of ${salesPageCount}`}
                    </MDTypography>
                    {salesPageCount > 1 && (
                      <MDPagination variant="gradient" color="info">
                        {salesPage > 0 && (
                          <MDPagination item onClick={() => setSalesPage((current) => current - 1)}>
                            <Icon sx={{ fontWeight: "bold" }}>chevron_left</Icon>
                          </MDPagination>
                        )}
                        {Array.from({ length: salesPageCount }, (_, index) => (
                          <MDPagination
                            item
                            key={index}
                            active={salesPage === index}
                            onClick={() => setSalesPage(index)}
                          >
                            {index + 1}
                          </MDPagination>
                        ))}
                        {salesPage < salesPageCount - 1 && (
                          <MDPagination item onClick={() => setSalesPage((current) => current + 1)}>
                            <Icon sx={{ fontWeight: "bold" }}>chevron_right</Icon>
                          </MDPagination>
                        )}
                      </MDPagination>
                    )}
                  </MDBox>
                )}
              </MDBox>
            </Card>
          </Grid>
        </Grid>
      </MDBox>
      {consultationClient && (
        <ClientConsultationForm
          client={consultationClient}
          onClose={() => setConsultationClient(null)}
          onSave={saveConsultation}
        />
      )}
      <Footer />
    </DashboardLayout>
  );
}

export default Sales;
