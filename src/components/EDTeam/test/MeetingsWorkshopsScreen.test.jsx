import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockRequest, mockUseAuth } = vi.hoisted(() => ({
  mockRequest: vi.fn(),
  mockUseAuth: vi.fn(),
}));

vi.mock("../../../API/axiosInstance", () => ({
  default: {
    request: mockRequest,
  },
}));

vi.mock("../../../context/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

import MeetingsWorkshopsScreen from "../MeetingsWorkshopsScreen";

describe("EDTeam MeetingsWorkshopsScreen Component", () => {
  beforeEach(() => {
    mockRequest.mockReset();
    mockUseAuth.mockReset();

    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      loading: false,
    });
  });

  it("should display accepted and declined counts for each ESD activity", async () => {
    mockRequest.mockResolvedValue({
      data: {
        success: true,
        data: [
          {
            activity_id: 1,
            name: "Supplier Workshop",
            description: "Workshop description",
            activity_date: "2026-04-10",
            status: "SCHEDULED",
            accepted_count: 5,
            declined_count: 2,
          },
          {
            activity_id: 2,
            name: "Networking Session",
            description: "Networking description",
            activity_date: "2026-05-12",
            status: "SCHEDULED",
            accepted_count: 3,
            declined_count: 1,
          },
        ],
      },
    });

    render(<MeetingsWorkshopsScreen />);

    expect(
      await screen.findByText("Supplier Workshop")
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText("Accepted count for Supplier Workshop")
    ).toHaveTextContent("5");
    expect(
      screen.getByLabelText("Declined count for Supplier Workshop")
    ).toHaveTextContent("2");

    expect(
      screen.getByLabelText("Accepted count for Networking Session")
    ).toHaveTextContent("3");
    expect(
      screen.getByLabelText("Declined count for Networking Session")
    ).toHaveTextContent("1");

    expect(screen.queryByText("Total Accepted")).not.toBeInTheDocument();
    expect(screen.queryByText("Total Declined")).not.toBeInTheDocument();
  });

  it("should default accepted and declined counts to 0 when missing", async () => {
    mockRequest.mockResolvedValue({
      data: {
        success: true,
        data: [
          {
            activity_id: 10,
            name: "Training Day",
            description: "Training details",
            activity_date: "2026-06-01",
            status: "SCHEDULED",
          },
        ],
      },
    });

    render(<MeetingsWorkshopsScreen />);

    expect(
      await screen.findByLabelText("Accepted count for Training Day")
    ).toHaveTextContent("0");
    expect(
      screen.getByLabelText("Declined count for Training Day")
    ).toHaveTextContent("0");
  });

  it("should replace the status badge with a three-dot menu containing Edit and Delete", async () => {
    const user = userEvent.setup();

    mockRequest.mockResolvedValue({
      data: {
        success: true,
        data: [
          {
            activity_id: 1,
            name: "Supplier Workshop",
            description: "Workshop description",
            activity_date: "2026-04-10",
            status: "SCHEDULED",
            accepted_count: 5,
            declined_count: 2,
          },
        ],
      },
    });

    render(<MeetingsWorkshopsScreen />);

    const menuButton = await screen.findByRole("button", {
      name: "Actions for Supplier Workshop",
    });

    expect(screen.queryByText("Scheduled")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Edit" })
    ).not.toBeInTheDocument();

    await user.click(menuButton);

    expect(
      screen.getByRole("menuitem", { name: "Edit" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Delete" })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("menuitem", { name: "Delete" })
    );

    expect(
      screen.getByRole("dialog")
    ).toHaveTextContent("Delete Event");

    await user.click(
      screen.getByRole("button", { name: "Cancel" })
    );

    await user.click(menuButton);
    await user.click(
      screen.getByRole("menuitem", { name: "Edit" })
    );

    expect(
      screen.getByRole("heading", { name: "Edit Event" })
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Event Name/i)
    ).toHaveValue("Supplier Workshop");
  });
});
