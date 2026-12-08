package pages;

import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.FindBy;

public class RegistrationPage extends BasePage{

    public RegistrationPage(WebDriver driver) {super(driver);}

    @FindBy(css = "header a[href='/login']")
    private WebElement loginLink;

    @FindBy(css = "main a[href='/register']")
    private WebElement registrationLink;

    @FindBy(id = "username")
    private WebElement usernameInput;

    @FindBy(xpath = "//main//*[@role='status' and contains(., 'Аккаунт создан')]")
    private WebElement registrationStatus;

    @FindBy(id = "email")
    private WebElement emailInput;

    @FindBy(id = "password")
    private WebElement passwordInput;

    @FindBy(id = "confirmPassword")
    private WebElement confirmPasswordInput;

    @FindBy(css = "button[type='submit']")
    private WebElement registrationButton;

    public void navigateToRegistrationPage() {
        wait.waitForClickable(loginLink);
        loginLink.click();
        wait.waitForClickable(registrationLink);
        registrationLink.click();
    }

    public void enterRegistrationUserName(String username) {
        wait.waitForVisibility(usernameInput);
        usernameInput.sendKeys(username);
    }

    public void enterRegistrationPassword(String password) {
        wait.waitForVisibility(passwordInput);
        passwordInput.sendKeys(password);
    }

    public void confirmRegistrationPassword(String confirmPassword) {
        wait.waitForVisibility(confirmPasswordInput);
        confirmPasswordInput.sendKeys(confirmPassword);
    }

    public void enterRegistrationEmail(String email) {
        wait.waitForClickable(emailInput);
        emailInput.sendKeys(email);
    }

    public void clickRegistration() {
        wait.waitForClickable(registrationButton);
        registrationButton.click();
    }

    public boolean isUserRegistered() {
        wait.waitForVisibility(registrationStatus);
        return registrationStatus.isDisplayed();
    }
}
