package kz.autorrent.entity.enums;

public enum VehicleStatus {
    ACTIVE,
    MAINTENANCE,
    ARCHIVED,

    /** Заявка владельца, ожидающая проверки администратором. */
    PENDING,
    /** Заявка владельца, отклонённая администратором. */
    REJECTED
}
