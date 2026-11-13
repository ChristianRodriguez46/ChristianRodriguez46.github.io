// Wait for the DOM content to be fully loaded before executing the script
document.addEventListener("DOMContentLoaded", function () {

    // Get the query string from the URL
    const queryString = window.location.search;

    // Check if there are query parameters in the URL
    if (queryString !== "") {

        // Parse the query string into a URLSearchParams object
        const urlParams = new URLSearchParams(queryString);

        // Build the output from the retrieved values (as text nodes, see addLine)
        const info = displayPersonalInfo(urlParams);

        // Display the output in the "output" div
        document.getElementById("output").replaceChildren(info);

        // Call the unified function to display checked values
        displayCheckedValues(urlParams);

    }
   
});

// Function to check form conditions before submission
function submitForm() {
     // Check if the form is valid
    if (validateForm()) {
        // Continue with your existing form submission logic
        return true;  // Allow form submission
    } else {
        // Stop form submission if validation fails
        return false;
    }
}

// Function to validate the form before submission
function validateForm() {

    // // Get the selected package radio button
    // const package = document.querySelector('input[name="package"]:checked');

    // // Get all selected checkboxes for exterior services
    // const selectedExteriorServices = document.querySelectorAll('input[name="E_services[]"]:checked');
   
    // // Get all selected checkboxes for interior services
    // const selectedIndteriorServices = document.querySelectorAll('input[name="I_services[]"]:checked');



    // Check if a package and at least one checkbox are not selected
    if (!package && selectedCheckboxes.length === 0 && selectedIndividualServices.length === 0) {
        // Display an alert if validation fails
        window.alert("Select a service");
        return false;
    }

    // Return true if validation passes
    return true;
}

// Unified function to display personal information
function displayPersonalInfo(urlParams) {

    const info = document.createDocumentFragment();

    const fname = urlParams.get('fname');
    const lname = urlParams.get('lname');
    const email = urlParams.get('email');
    const address = urlParams.get('address');
    const car = urlParams.get('car');
    const date = urlParams.get('date');
    const p_service = urlParams.get('p_service');

    if (fname) {
        addLine(info, "Name: ", fname);
    }

    if (lname) {
        addLine(info, "Name: ", fname);
    }

    if (email) {
        addLine(info, "Email: ", email);
    }

    if (address) {
        addLine(info, "Address: ", address);
    }

    if(car){
        addLine(info, "Car: ", car);
    }

    if (date) {
        // Format the date and time
        const formattedDate = formatDateTime(date);
        addLine(info, "Date: ", formattedDate);
    }

    if (p_service) {
        addLine(info, "Package: ", p_service);
    }

    return info;
}

// Adds one "Label: value" line to the output. The value goes in as a text
// node, so anything typed into the URL is shown as text and never runs as
// HTML or script.
function addLine(parent, label, value) {
    parent.appendChild(document.createTextNode(label + value));
    parent.appendChild(document.createElement("br"));
}

// Function to format date and time
function formatDateTime(dateTimeString) {

    const options = {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    };

    // Parse the input dateTimeString and format it
    const formattedDateTime = new Date(dateTimeString).toLocaleString('en-US', options);

    return formattedDateTime.replace(',', ' T:');
}

// Unified function to display checked checkboxes and individual services
function displayCheckedValues(urlParams) {

    // Initialize an array to store the values of checked checkboxes and individual services
    let selectedValues = [];

    // Get all checkboxes on the page
    let checkboxes = document.querySelectorAll('input[type="checkbox"]');

    // Loop through each checkbox
    checkboxes.forEach(function (checkbox) {

        // Check if the checkbox is checked
        if (checkbox.checked) {
            // Add the value of the checked checkbox to the array
            selectedValues.push(checkbox.value);
        }
    });

    // Additional block for displaying individual services
    const selectedIndividualServices = urlParams.getAll('I_serv');

    if (selectedIndividualServices.length > 0) {
        selectedValues = selectedValues.concat(selectedIndividualServices);
    }

    // Check if there are selected values
    if (selectedValues.length > 0) {

        // Build the list from elements, with each value set as text
        const heading = document.createElement('h6');
        heading.textContent = 'Individual Services:';
        const list = document.createElement('ul');

        selectedValues.forEach(function (value) {
            const item = document.createElement('li');
            item.textContent = value;
            list.appendChild(item);
        });

        // Display the list in the "Is_container" div
        document.getElementById("Is_container").replaceChildren(heading, list);

    } else {
        // Display an alert if no checkboxes or individual services are selected
        window.alert("Select a service");
    }
}

