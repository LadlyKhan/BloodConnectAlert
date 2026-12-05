
(async function () {
  const profile = await BCBoot.start({
    protect: true,
    roles: ["requester"],
    page: "request-new"
  });

  if (!profile) return;

  const form = document.getElementById("blood-request-form");
  const button = document.getElementById("submit-request");
  const message = document.getElementById("request-message");
  const locationButton = document.getElementById("use-current-location");
  const locationMessage = document.getElementById("location-message");
  const latitudeInput = document.getElementById("latitude");
  const longitudeInput = document.getElementById("longitude");

  const locationButtonMarkup = locationButton.innerHTML;

  function showLocationMessage(text, isError = false) {
    locationMessage.textContent = text;
    locationMessage.className = isError
      ? "text-xs text-red-600"
      : "text-xs text-green-700";
  }

  locationButton.addEventListener("click", function () {
    if (!window.isSecureContext) {
      showLocationMessage(
        "Location access requires a secure HTTPS page. Open the deployed Vercel website or use localhost.",
        true
      );
      return;
    }

    if (!navigator.geolocation) {
      showLocationMessage(
        "This browser does not support location access. Try a recent version of Chrome, Edge, or Firefox.",
        true
      );
      return;
    }

    locationButton.disabled = true;
    locationButton.innerHTML =
      '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Getting Location...';
    showLocationMessage("Waiting for your browser's location permission...");

    navigator.geolocation.getCurrentPosition(
      function (position) {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;
        const accuracy = Math.round(position.coords.accuracy);

        latitudeInput.value = latitude.toFixed(6);
        longitudeInput.value = longitude.toFixed(6);

        showLocationMessage(
          `Location captured (approximately ${accuracy} m accuracy). Confirm this is the hospital/collection location before submitting.`
        );

        locationButton.disabled = false;
        locationButton.innerHTML = locationButtonMarkup;
      },
      function (error) {
        let errorText = "Could not get your location. Please try again.";

        if (error.code === error.PERMISSION_DENIED) {
          errorText = "Location permission was denied. Allow location access in your browser's site settings, then try again.";
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          errorText = "Your device could not determine its location. Check that location services are enabled and try again.";
        } else if (error.code === error.TIMEOUT) {
          errorText = "Location request timed out. Move to an area with better GPS or network reception and try again.";
        }

        showLocationMessage(errorText, true);
        locationButton.disabled = false;
        locationButton.innerHTML = locationButtonMarkup;
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 60000
      }
    );
  });

  function showMessage(text, isError = false) {
    message.textContent = text;
    message.className = isError
      ? "text-sm text-red-600"
      : "text-sm text-green-700";
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();

    const session = await BCSession.getSession();

    if (!session) {
      showMessage("Your session has expired. Please sign in again.", true);
      return;
    }

    const requiredAt = new Date(
      document.getElementById("required-at").value
    );

    if (Number.isNaN(requiredAt.getTime())) {
      showMessage("Please select a valid required date and time.", true);
      return;
    }

    if (requiredAt <= new Date()) {
      showMessage("The required date and time must be in the future.", true);
      return;
    }

    // Validate quantity: whole number between 1 and 100
const quantity = Number(document.getElementById("quantity").value);

if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
  showMessage("Quantity must be a whole number between 1 and 100.", true);
  return;
}

// Validate Bangladesh mobile number
const phone = document.getElementById("requester-contact").value.trim();
const cleanPhone = phone.replace(/[\s()-]/g, "");

const bdPhonePattern = /^(?:01[3-9]\d{8}|\+?8801[3-9]\d{8})$/;

if (!bdPhonePattern.test(cleanPhone)) {
  showMessage("Enter a valid Bangladesh mobile number, e.g. 01712345678.", true);
  return;
}

    const latitudeValue = latitudeInput.value.trim();
    const longitudeValue = longitudeInput.value.trim();

    if (!latitudeValue || !longitudeValue) {
      showMessage(
        "Please use the 'Use My Current Location' button while you are at the hospital or collection location.",
        true
      );
      return;
    }

    const latitude = Number(latitudeValue);
    const longitude = Number(longitudeValue);

    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      showMessage("The detected location is invalid. Please capture your location again.", true);
      return;
    }

    const request = {
      requester_profile_id: session.user.id,
      blood_group: document.getElementById("blood-group").value,
quantity: quantity,      quantity_unit: document.getElementById("quantity-unit").value,
      urgency: document.getElementById("urgency").value,
      required_at: requiredAt.toISOString(),
      patient_reference:
        document.getElementById("patient-reference").value.trim() || null,
      facility_name:
        document.getElementById("facility-name").value.trim() || null,
      address: document.getElementById("address").value.trim(),
      latitude,
      longitude,
      requester_contact:
        document.getElementById("requester-contact").value.trim(),
      status: "Pending"
    };

        // Check for a possible duplicate request
    button.disabled = true;
    button.textContent = "Checking for duplicates...";

    const tenMinutesAgo = new Date(
      Date.now() - 10 * 60 * 1000
    ).toISOString();

    const { data: duplicates, error: duplicateError } =
      await supabaseClient
        .from("blood_requests")
        .select("id, created_at")
        .eq("requester_profile_id", session.user.id)
        .eq("blood_group", request.blood_group)
        .eq("quantity", request.quantity)
        .eq("quantity_unit", request.quantity_unit)
        .eq("requester_contact", request.requester_contact)
        .eq("address", request.address)
        .gte("created_at", tenMinutesAgo)
        .in("status", [
          "Pending",
          "Verified",
          "Matching",
          "Partially Fulfilled"
        ])
        .limit(1);

    if (duplicateError) {
      console.error("Duplicate check failed:", duplicateError);
      button.disabled = false;
      button.innerHTML =
        '<i class="fa-solid fa-paper-plane mr-2"></i>Submit Blood Request';

      showMessage(
        "Could not check for duplicate requests: " +
        duplicateError.message,
        true
      );
      return;
    }

    if (duplicates && duplicates.length > 0) {
      const proceed = confirm(
        "A similar active blood request was submitted within the last 10 minutes. Do you still want to submit another request?"
      );

      if (!proceed) {
        button.disabled = false;
        button.innerHTML =
          '<i class="fa-solid fa-paper-plane mr-2"></i>Submit Blood Request';

        showMessage("Submission cancelled. No duplicate request was created.");
        return;
      }
    }

    button.textContent = "Submitting request...";

    const { data, error } = await supabaseClient
      .from("blood_requests")
      .insert(request)
      .select("id")
      .single();

    button.disabled = false;
    button.innerHTML =
      '<i class="fa-solid fa-paper-plane mr-2"></i>Submit Blood Request';
    if (error) {
      console.error("Blood request submission failed:", error);
      showMessage("Request could not be submitted: " + error.message, true);
      return;
    }

    form.reset();
    locationMessage.textContent =
      "Location not set yet. Press the button and allow location access when your browser asks.";
    locationMessage.className = "text-xs text-slate-600";

    showMessage(
      "Blood request submitted successfully. Reference: " + data.id +
      ". It is now waiting for Verifier review."
    );
  });
})();
