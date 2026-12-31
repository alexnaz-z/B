// ==========================================
// 1. CONNECT TO SUPABASE
// ==========================================
const supabaseUrl = "https://lclmsrfgjnbrqappaage.supabase.co"
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxjbG1zcmZnam5icnFhcHBhYWdlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1MDA2MjQsImV4cCI6MjExMzA3NjYyNH0.thA075CoGTjENSNgZQDZFL8L-YEYrlyqGeTKSgJrt8w"

const supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey)

// ==========================================
// 2. GRAB HTML ELEMENTS
// ==========================================
// Top-level route sections (paired with [hidden] { display: none !important; } in CSS)
const authSection = document.getElementById("authentication")
const dashboardSection = document.getElementById("dashboard")
const appointmentsSection = document.getElementById("appointments")
// const feedbackSection = document.getElementById("feedback")
const settings_accountSection = document.getElementById("settings_account")

// Auth panels & switch buttons
const loginPanel = document.querySelector("#authentication .logIn")
const signupPanel = document.querySelector("#authentication .signUp")
const showSignupBtn = document.getElementById("showSignupBtn")
const showLoginBtn = document.getElementById("showLoginBtn")

// Action buttons
const signupBtn = document.getElementById("signupBtn")
const loginBtn = document.getElementById("loginBtn")
const logoutBtn = document.getElementById("logoutBtn")
const closeLogoutDialog = document.getElementById("logoutDialog")
// const openSettingsBtn = document.getElementById("openSettingsBtn")
const cancelSettingsBtn = document.getElementById("cancelSettingsBtn")
const saveSettingsBtn = document.getElementById("saveSettingsBtn")

// Settings form & status text
const settingsForm = document.getElementById("settingsForm")
const settingsStatusEl = document.getElementById("settingsStatus")

// Dashboard profile display elements
const profileNameEl = document.getElementById("profileName")
const handleEl = document.getElementById("profileHandle")
const emailEl = document.getElementById("profileEmail")
const roleTextEl = document.getElementById("profileRoleText")
const avatarEl = document.getElementById("avatarImg")
const avatarFallbackEl = document.getElementById("avatarFallback")
const statusEl = document.getElementById("dashboardStatus")

// Navbar avatar elements
const navAvatarEl = document.getElementById("navAvatarImg")
const navAvatarFallbackEl = document.getElementById("navAvatarFallback")

const avatarTargets = [
    { img: avatarEl, fallback: avatarFallbackEl },
    { img: navAvatarEl, fallback: navAvatarFallbackEl }
]

// ==========================================
// 3. SHARED STATE & SINGLE-FILE HASH ROUTER
// ==========================================
// Maps each URL hash to its <section> element so only one view is active at a time
const ROUTE_SECTIONS = {
    "#authentication": authSection,
    "#dashboard": dashboardSection,
    "#appointments": appointmentsSection,
    // "#feedback": feedbackSection,
    "#settings_account": settings_accountSection
}

let currentUser = null
let currentProfile = null
let isSwitchingAuthPanel = false
let isPasswordRecovery = false

// ACTIVE STATUS ON NAV LINKS (initialized after DOM elements are declared)
const navLinks = [...document.querySelectorAll(".burgerMenuLinks :is(a, button), nav ul li a")]

// Extracts the primary hash (e.g. "#feedback") and applies auth rules
function getAllowedHash() {
    const raw = (window.location.hash || "").toLowerCase()
    const baseHash = raw.split("#").filter(Boolean)[0]
    const normalized = baseHash ? `#${baseHash}` : ""

    // Allow #feedback whether signed in or out; guard #dashboard behind auth
    if (!currentUser) {
        return /* normalized === "#feedback" ? "#feedback" : */ "#authentication"
    }

    if (ROUTE_SECTIONS[normalized]) {
        return normalized
    }

    return "#dashboard"
}

// Hides EVERY route section first, then unhides ONLY the active one (Back/Forward safe)
function renderRoute() {
    const activeHash = getAllowedHash()

    Object.entries(ROUTE_SECTIONS).forEach(([hash, sectionEl]) => {
        if (!sectionEl) return
        sectionEl.hidden = hash !== activeHash
    })

    // active state for nav links
    navLinks.forEach((el) => {
        el.classList.toggle("active", el.getAttribute("href")?.toLowerCase() === activeHash)
    })

    // Reset auth form state whenever returning to #authentication
    if (activeHash === "#authentication") {
        resetAuthFormState()
    }

    // Section 3: inside renderRoute()
    if (activeHash === "#settings_account") {
        populateSettingsForm()
    }
}

// Keeps the URL hash in sync without replacing history when switching views via code
function navigateToHash(targetHash) {
    if (window.location.hash.toLowerCase() === targetHash) {
        renderRoute()
        return
    }
    window.location.hash = targetHash
}

// ==========================================
// 4. UI HELPER FUNCTIONS
// ==========================================

function switchAuthPanel(targetMode) {
    if (isSwitchingAuthPanel) return

    const outgoing = targetMode === "signup" ? loginPanel : signupPanel
    const incoming = targetMode === "signup" ? signupPanel : loginPanel

    if (!incoming.hidden && !outgoing.hidden) return
    if (!incoming.hidden && outgoing.hidden) return

    isSwitchingAuthPanel = true

    const finishSwitch = () => {
        outgoing.hidden = true
        outgoing.classList.remove("is-fading")

        incoming.classList.add("is-fading")
        incoming.hidden = false

        // Force reflow so CSS opacity transitions from 0 -> 1
        void incoming.offsetWidth
        incoming.classList.remove("is-fading")

        isSwitchingAuthPanel = false
    }

    outgoing.classList.add("is-fading")

    const fallbackTimer = setTimeout(finishSwitch, 300)
    outgoing.addEventListener("transitionend", function onEnd(e) {
        if (e.propertyName !== "opacity") return
        outgoing.removeEventListener("transitionend", onEnd)
        clearTimeout(fallbackTimer)
        finishSwitch()
    })
}

showSignupBtn.addEventListener("click", () => switchAuthPanel("signup"))
showLoginBtn.addEventListener("click", () => switchAuthPanel("login"))

// Toggle password visibility (text <-> password) and swap Phosphor eye icon
document.querySelectorAll(".password-toggle").forEach((toggleBtn) => {
    toggleBtn.addEventListener("click", () => {
        const input = document.getElementById(toggleBtn.dataset.target)
        if (!input) return

        const isHidden = input.type === "password"
        input.type = isHidden ? "text" : "password"

        toggleBtn.setAttribute("aria-pressed", String(isHidden))
        toggleBtn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password")

        const icon = toggleBtn.querySelector("i")
        if (icon) {
            icon.classList.toggle("ph-eye-slash", !isHidden)
            icon.classList.toggle("ph-eye", isHidden)
        }
    })
})

// Resets panels and password fields when leaving the logged-in views for #authentication
function resetAuthFormState() {
    // settingsForm.hidden = true
    loginPanel.hidden = false
    loginPanel.classList.remove("is-fading")
    signupPanel.hidden = true
    signupPanel.classList.remove("is-fading")

    document.querySelectorAll(".password-field input").forEach((input) => {
        input.type = "password"
    })
    document.querySelectorAll(".password-toggle").forEach((btn) => {
        btn.setAttribute("aria-pressed", "false")
        btn.setAttribute("aria-label", "Show password")
        const icon = btn.querySelector("i")
        if (icon) {
            icon.classList.remove("ph-eye")
            icon.classList.add("ph-eye-slash")
        }
    })
}

function pickFirst(...values) {
    for (const value of values) {
        if (value) return value
    }
    return ""
}

async function fetchUserProfile(userId) {
    const { data, error } = await supabaseClient
        .from("profiles")
        .select("full_name, username, role, avatar_url")
        .eq("id", userId)
        .maybeSingle()

    return { profile: data, error }
}

function getInitials(name) {
    const parts = (name || "").trim().split(/\s+/).filter(Boolean)
    if (parts.length === 0) return "?"
    if (parts.length === 1) return parts[0][0].toUpperCase()
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function renderAvatarSlot(imgEl, fallbackEl, avatarUrl, initials, cacheBust) {
    if (!imgEl || !fallbackEl) return

    fallbackEl.innerText = initials

    if (!avatarUrl) {
        imgEl.removeAttribute("src")
        imgEl.hidden = true
        fallbackEl.hidden = false
        return
    }

    imgEl.src = `${avatarUrl}?t=${cacheBust}`
    imgEl.hidden = false
    fallbackEl.hidden = true
}

function renderAvatar(avatarUrl, fullName) {
    const initials = getInitials(fullName)
    const cacheBust = Date.now()

    for (const { img, fallback } of avatarTargets) {
        renderAvatarSlot(img, fallback, avatarUrl, initials, cacheBust)
    }
}

// Syncs user profile data and renders the active route without overwriting #contact (feedback section?)
async function renderDashboard(user) {
    currentUser = user

    if (!user) {
        currentProfile = null
        statusEl.innerText = "Logged out."
        renderRoute()
        return
    }

    statusEl.innerText = "Loading profile..."
    renderRoute()

    const { profile, error } = await fetchUserProfile(user.id)
    currentProfile = profile

    // Section 4: inside renderDashboard(user), right after currentProfile = profile
    if (getAllowedHash() === "#settings_account") {
        populateSettingsForm()
    }

    const metadata = user.user_metadata || {}
    const fullName = pickFirst(profile?.full_name, metadata.full_name, "Member")
    const username = pickFirst(profile?.username, metadata.username)
    const role = pickFirst(profile?.role, "user")

    profileNameEl.innerText = fullName
    handleEl.innerText = username ? `@${username}` : ""
    emailEl.innerText = user.email || ""
    roleTextEl.innerText = role

    renderAvatar(profile?.avatar_url, fullName)

    if (error) {
        statusEl.innerText = error.message
    } else if (!profile) {
        statusEl.innerText = "Profile row not found yet - open Settings and click Save Changes to create it."
    } else {
        statusEl.innerText = ""
    }
}

// Re-render sections on manual hash edits or browser Back/Forward buttons
window.addEventListener("hashchange", renderRoute)
window.addEventListener("DOMContentLoaded", renderRoute)

// ==========================================
// 5. SETTINGS PANEL
// ==========================================


// Section 5: helper to prefill inputs from currentProfile / metadata
function populateSettingsForm() {
    if (!currentUser || !settingsForm) return

    const metadata = currentUser.user_metadata || {}
    const fullNameInput = settingsForm.querySelector("#editFullName")
    const usernameInput = settingsForm.querySelector("#editUsername")
    const avatarInput = settingsForm.querySelector("#editAvatar")
    const passwordInput = settingsForm.querySelector("#editPassword")

    if (fullNameInput) fullNameInput.value = pickFirst(currentProfile?.full_name, metadata.full_name)
    if (usernameInput) usernameInput.value = pickFirst(currentProfile?.username, metadata.username)
    if (avatarInput) avatarInput.value = ""
    if (passwordInput) passwordInput.value = ""
    if (settingsStatusEl) settingsStatusEl.innerText = ""
}


async function uploadAvatarIfSelected(userId, file) {
    if (!file) {
        return currentProfile?.avatar_url || null
    }

    const fileExtension = (file.name.split(".").pop() || "jpg").toLowerCase()
    const filePath = `${userId}/avatar.${fileExtension}`

    const { error: uploadError } = await supabaseClient.storage
        .from("avatars")
        .upload(filePath, file, {
            upsert: true,
            contentType: file.type
        })

    if (uploadError) {
        throw uploadError
    }

    const { data: publicData } = supabaseClient.storage
        .from("avatars")
        .getPublicUrl(filePath)

    return publicData.publicUrl
}

settingsForm.addEventListener("submit", async (event) => {
    event.preventDefault()
    if (!currentUser) return

    const fullName = document.getElementById("editFullName").value.trim()
    const username = document.getElementById("editUsername").value.trim().toLowerCase()
    const file = document.getElementById("editAvatar").files?.[0]
    const newPassword = document.getElementById("editPassword").value

    saveSettingsBtn.disabled = true
    settingsStatusEl.innerText = "Saving..."

    try {
        const avatarUrl = await uploadAvatarIfSelected(currentUser.id, file)

        const profilePayload = {
            id: currentUser.id,
            full_name: fullName,
            username: username,
            avatar_url: avatarUrl,
            updated_at: new Date().toISOString()
        }

        if (currentProfile?.role) {
            profilePayload.role = currentProfile.role
        }

        const { error: profileError } = await supabaseClient
            .from("profiles")
            .upsert(profilePayload, { onConflict: "id" })

        if (profileError) throw profileError

        const authUpdates = {
            data: { full_name: fullName, username: username }
        }
        if (newPassword) {
            authUpdates.password = newPassword
        }

        const { error: authError } = await supabaseClient.auth.updateUser(authUpdates)
        if (authError) throw authError
        isPasswordRecovery = false

        // settingsForm.hidden = true
        await renderDashboard(currentUser)
        alert("Settings updated!")
    } catch (err) {
        settingsStatusEl.innerText = err.message || "Failed to update settings."
    } finally {
        saveSettingsBtn.disabled = false
    }
})

// ==========================================
// 6. AUTH ACTIONS
// ==========================================

loginBtn.addEventListener("click", async () => {
    const email = document.getElementById("loginEmail").value.trim()
    const password = document.getElementById("loginPassword").value

    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password })

    if (error) {
        alert(error.message)
        return
    }

    navigateToHash("#dashboard")
    await renderDashboard(data.user)
})

signupBtn.addEventListener("click", async () => {
    const fullName = document.getElementById("signupName").value.trim()
    // const username = document.getElementById("signupUsername").value.trim().toLowerCase()
    const email = document.getElementById("signupEmail").value.trim()
    const password = document.getElementById("signupPassword").value

    const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
            data: { full_name: fullName /* , username: username */ }
        }
    })

    if (error) {
        alert(error.message)
        return
    }

    if (data.session) {
        navigateToHash("#dashboard")
        await renderDashboard(data.user)
    } else {
        alert("User registered successfully! Check your email to confirm your account.")
    }
})

// LOGOUT BUTTON EVENTS
logoutBtn.addEventListener("click", async () => {
    closeLogoutDialog.close()

    const { error } = await supabaseClient.auth.signOut()

    if (error) {
        alert(error.message)
        return
    }

    clearAuthInputs()
    navigateToHash("#authentication")
    await renderDashboard(null)
})


function clearAuthInputs() {
    document
        .querySelectorAll("#authentication input")
        .forEach((input) => {
            if (input.type !== "file") {
                input.value = ""
            }
        })
}

// ==========================================
// 7. SESSION SYNC ON PAGE LOAD / REFRESH
// ==========================================

// Listen for live auth changes (sign-in, sign-out, token refresh, password recovery)
supabaseClient.auth.onAuthStateChange(async (event, session) => {
    if (event === "PASSWORD_RECOVERY") {
        isPasswordRecovery = true
        currentUser = session?.user ?? null

        const targetHash = sessionStorage.getItem("postRecoveryHash") || "#settings_account"
        sessionStorage.removeItem("postRecoveryHash")

        // Clean the #access_token=... fragment from the address bar after Supabase reads it
        history.replaceState(null, "", `${window.location.pathname}${targetHash}`)

        navigateToHash(targetHash)
        await renderDashboard(session?.user ?? null)

        if (settingsStatusEl) {
            settingsStatusEl.innerText = "Recovery link verified. Enter a new password below."
        }
        document.getElementById("editPassword")?.focus()
        return
    }

    renderDashboard(session?.user ?? null)
})

// Run an initial session check on page load/refresh
async function checkSession() {
    const { data: { session } } = await supabaseClient.auth.getSession()
    await renderDashboard(session?.user ?? null)
}

checkSession()

// ==========================================
// 8. NAVBAR & BURGER MENU CONTROLS
// ==========================================


// CLOSE ALL DIALOG WRAPPERS WITH .dialogWrapper CLASS WHEN BACKDROP IS CLICKED
const wrappers = document.querySelectorAll(".dialogWrapper");

wrappers.forEach((wrapper) => {
    const dialog = wrapper.closest("dialog");
    if (!dialog) return;

    dialog.addEventListener("click", (e) => {
        if (!wrapper.contains(e.target)) {
            dialog.close();
        }
    });
});


// BURGER BUTTON ANIMATE CLOSE/OPEN with BURGER MENU 
const burger = document.getElementById("burger");
const menu = document.getElementById("burgerMenu");

function syncBurgerState(isOpen, { animateClose = false } = {}) {
    burger.classList.toggle("active", isOpen);
    burger.classList.toggle("closing", !isOpen && animateClose);
    burger.setAttribute("aria-expanded", String(isOpen));
}

menu.addEventListener("toggle", (event) => {
    const isOpen = event.newState === "open";
    const wasOpen = event.oldState === "open";
    syncBurgerState(isOpen, { animateClose: !isOpen && wasOpen });
});


// Close #burgerMenu when any "a[href]" is clicked
menu.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (!link) return;

    // Let the browser navigate to the selected section/page, then close the popover
    menu.hidePopover();
});





// // animate page transition
// function renderRoute() {
//     const applyRoute = () => {
//         const activeHash = getAllowedHash();
//         Object.entries(ROUTE_SECTIONS).forEach(([h, el]) => {
//             if (el) el.hidden = h !== activeHash;
//         });
//         navItems.forEach((el) => {
//             el.classList.toggle("active", el.getAttribute("href")?.toLowerCase() === activeHash);
//         });
//         if (activeHash === "#authentication") resetAuthFormState();
//         if (activeHash === "#appointments") populateSettingsForm();
//     };

//     if (!document.startViewTransition) {
//         applyRoute();
//         return;
//     }

//     document.startViewTransition(applyRoute);
// }



const forgotPwDialog = document.getElementById('forgotPwDialog');
const forgotPwForm = document.getElementById('forgotPwForm');
const forgotPwEmailInput = document.getElementById('forgotPwEmail');
const confirmForgotPwBtn = document.getElementById('confirmForgotPwBtn');


const REDIRECT_URL = "https://alexnaz-z.github.io/B/"

forgotPwForm.addEventListener("submit", async (event) => {
    event.preventDefault()

    const email = forgotPwEmailInput.value.trim()
    if (!email) return

    const originalBtnHtml = confirmForgotPwBtn.innerHTML
    confirmForgotPwBtn.disabled = true
    confirmForgotPwBtn.innerHTML = '<i class="ph ph-spinner"></i>Sending...'

    try {
        const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
            redirectTo: REDIRECT_URL,
        })

        if (error) {
            console.error("Reset password error:", error.message)
            alert(error.message)
            return
        }

        alert("Reset link sent. Check your inbox (and spam folder).")
        forgotPwForm.reset()
        forgotPwDialog.close()
    } catch (err) {
        console.error("Unexpected error:", err)
        alert("Could not send reset email. Please try again.")
    } finally {
        confirmForgotPwBtn.disabled = false
        confirmForgotPwBtn.innerHTML = originalBtnHtml
    }
})






// theme
const THEME_STORAGE_KEY = "theme";
const root = document.documentElement;
const themeSwitch = document.getElementById("themeSwitch");

function getSystemTheme() {
    return window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark";
}

function applyTheme(theme) {
    root.dataset.theme = theme;
    root.style.colorScheme = theme;

    if (themeSwitch) {
        themeSwitch.setAttribute("aria-pressed", String(theme === "light"));
    }
}

// Initialize from saved preference or OS setting
const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
applyTheme(savedTheme === "light" || savedTheme === "dark" ? savedTheme : getSystemTheme());

themeSwitch?.addEventListener("click", () => {
    const current = root.dataset.theme === "light" ? "light" : "dark";
    const next = current === "dark" ? "light" : "dark";
    localStorage.setItem(THEME_STORAGE_KEY, next);
    applyTheme(next);
});