public sealed class LoadingBay
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string Name { get; set; } = string.Empty;

    public Guid? LoadingDockId { get; set; }

    public List<LoadingBayOutlinePoint> Outline { get; set; } = [];
}

public sealed record LoadingBayOutlinePoint(double Xmm, double Ymm);

/// <summary>A separate wall opening connecting an outdoor loading bay to the factory hall.</summary>
public sealed class LoadingBayDoor
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public Guid LoadingBayId { get; set; }
    public double WidthMm { get; set; } = 2200;
    public double HeightMm { get; set; } = 2500;
    public double BoundaryOffsetMm { get; set; }
}
