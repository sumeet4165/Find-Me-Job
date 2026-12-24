package com.sumeet.job.job_portal_user_service.controller;

import com.sumeet.job.Domains.UserStatus;
import com.sumeet.job.DTOs.Response.UserResponse;
import com.sumeet.job.job_portal_user_service.Mappers.UserMapper;
import com.sumeet.job.job_portal_user_service.Repository.UserRepo;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.time.LocalDateTime;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequiredArgsConstructor
class Profiles {
    private final UserRepo users;

    record Profile(@NotBlank @Size(max=120) String fullName, @Size(max=30) String phone,
                   @Size(max=180000) String profileImage) {}

    @GetMapping("/users/me")
    UserResponse current(Principal p) {
        return UserMapper.toUserResponse(users.findByEmail(p.getName()));
    }

    @PutMapping("/users/me")
    UserResponse edit(Principal p, @Valid @RequestBody Profile profile) {
        var user = users.findByEmail(p.getName());
        user.setFullName(profile.fullName());
        user.setPhone(profile.phone());
        user.setProfileImage(profile.profileImage());
        return UserMapper.toUserResponse(users.save(user));
    }

    @GetMapping("/admin/users")
    List<UserResponse> list() {
        return users.findAll().stream().map(UserMapper::toUserResponse).toList();
    }

    @PutMapping("/admin/users/{id}/{status}")
    UserResponse status(Principal p, @PathVariable long id, @PathVariable UserStatus status) {
        var user = users.findById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
        if (user.getEmail().equals(p.getName())) throw new ResponseStatusException(CONFLICT);
        user.setUserStatus(status);
        user.setSuspendTime(status == UserStatus.SUSPENDED ? LocalDateTime.now() : null);
        user.setDeletedTime(status == UserStatus.DELETED ? LocalDateTime.now() : null);
        return UserMapper.toUserResponse(users.save(user));
    }
}

@RestControllerAdvice
class AuthErrors {
    @ExceptionHandler(org.springframework.security.core.AuthenticationException.class)
    @ResponseStatus(UNAUTHORIZED)
    java.util.Map<String,String> invalid() {
        return java.util.Map.of("message","Invalid credentials or inactive account");
    }
}
