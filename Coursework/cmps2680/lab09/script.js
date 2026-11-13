window.addEventListener("load", function(){

    const queryString = window.location.search;

    if(queryString != ""){
        const urlParams = new URLSearchParams(queryString);
        
        //grabs values from forms
        const fName = urlParams.get('fName');
        const lName = urlParams.get('lName');
        const email = urlParams.get('email');
        const birthday = urlParams.get('birthday');
        
        //builds the output in the "output div", one line per value
        const output = document.getElementById("Output");
        output.replaceChildren();
        addLine(output, "First Name: ", fName);
        addLine(output, "Last Name: ", lName);
        addLine(output, "Email: ", email);
        addLine(output, "Birthday: ", birthday);

    };
});

//adds one "Label: value" line. The value goes in as a text node, so anything
//typed into the URL is shown as text and never runs as HTML or script.
function addLine(parent, label, value) {
    parent.appendChild(document.createTextNode(label + value));
    parent.appendChild(document.createElement("br"));
}
