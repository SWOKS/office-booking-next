package tests;

import base.BaseTest;
import org.junit.jupiter.api.Test;
import steps.LoginSteps;
import steps.RegistrationSteps;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertTrue;

public class LoginTest extends BaseTest {

    @Test
    void loginTest() {
        String username = "login_" + UUID.randomUUID();
        String password = UUID.randomUUID().toString();
        RegistrationSteps registrationSteps = new RegistrationSteps(driver);
        registrationSteps.registration(username, password, password, username + "@example.test");
        assertTrue(registrationSteps.isRegistrationSuccessful());

        LoginSteps loginSteps = new LoginSteps(driver);
        loginSteps.login(username, password);
        assertTrue(loginSteps.isLoginSuccessful());
    }
}
