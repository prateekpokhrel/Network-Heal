package com.neuroheal.dto; import jakarta.validation.constraints.*;
public record NodeRequest(@NotBlank String nodeId,@NotBlank String type,@NotNull Double battery,@NotNull Double cpu,@NotNull Double x,@NotNull Double y,@NotNull String status){}
